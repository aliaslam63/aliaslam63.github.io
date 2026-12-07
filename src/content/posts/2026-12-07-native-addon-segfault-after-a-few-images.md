---
title: "Node dies with exit code 139 after the third image: a native addon outliving its Node version"
description: "An image pipeline crashed with a bare segfault, no JS error and no stack, but only on real photos and only after a few of them. Here is how it was isolated."
pubDate: 2026-12-07
category: debugging
tags: [nodejs, sharp, native-addons, docker, images]
draft: false
---

## The symptom

A script that processes phone photos (rotate to EXIF orientation, then a couple of resizes)
ran fine on the first two or three images and then the whole process vanished. Exit code
`139`. No exception, no stack trace, nothing in the logs.

`139` is `128 + 11`, meaning the process was killed by signal 11, `SIGSEGV`. JavaScript does
not segfault. Something written in C or C++ inside the process did.

## Why it was confusing

- **It wasn't the first image.** One photo always worked, so the code "worked".
- **Test images were fine.** Images generated in memory with `sharp({ create: ... })` never
  crashed, however many were processed.
- **Nothing pointed at our code.** The last log line was always from somewhere ordinary,
  which made the crash look random.

## Narrowing it down

1. **Strip the app away.** A ten-line script that only did `sharp(file).rotate().resize(...)`
   on the same photos in a loop crashed the same way. That rules out the application code.
2. **Change one variable at a time.**
   - Same photos, one file per `node` process: no crash.
   - Same loop, synthetic images: no crash.
   - Same loop, real full-size photos: crash after 3 or 4.
3. **Compare environments.** The local dev container ran a current Node major. Production
   ran a much older one, and CI ran a third. The project pinned a 2020-era major of `sharp`,
   built and tested against the Node versions of that time.

## Root cause

A native addon several years and several Node majors older than the runtime it was loaded
into. Native addons link against Node's internals and a bundled image library (libvips for
`sharp`). Memory-heavy work, such as large decoded photos, rotation buffers and repeated
allocation, is exactly where an old addon on a new runtime falls over. Small synthetic
images never put enough pressure on it to show.

The giveaway: it reproduced with the library alone and disappeared when the process was
fresh each time.

## The fix

Short term, inside the mismatched container:

- Process **one real image per process** (`for f in *.jpg; do node process.js "$f"; done`)
  for bulk runs.
- Keep automated tests on synthetic images, which are stable, and run real-photo checks as
  separate invocations.

Real fix: run the same Node major in dev, CI and production, and upgrade the native addon
to a release that supports it. Three different Node majors across three environments is a
bug waiting to be found.

## What to take away

- **Exit code 139, no stack trace: suspect native code first.** Look for `sharp`, `bcrypt`,
  `canvas`, database drivers with C bindings, anything with a `binding.gyp` or prebuilt
  `.node` file.
- **Reproduce with the library alone** before reading your own code for the bug.
- **"Works for one, fails for many"** points to accumulated state: memory, handles, caches.
  Process-per-item is a crude but reliable way to prove it.
- **Pin your runtime as carefully as your dependencies.** An addon version is only safe
  together with the Node version it was built for.
