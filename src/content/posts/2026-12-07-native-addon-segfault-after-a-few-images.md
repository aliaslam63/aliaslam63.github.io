---
title: "Node dies with exit code 139 after the third image (likely a native addon outliving its Node version)"
description: "An image pipeline crashed with a bare segfault, no JS error and no stack, but only on real photos and only after a few of them. What we know, and the likely cause."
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
- **Nothing pointed at our code.** With no JS error and no stack, there was no line of
  application code to start from.

## What we know

These are the observations that held up. Each one is useful on its own, whatever order you
reach them in:

- **It reproduces with the library alone.** Calling `sharp(file).rotate().resize(...)` on the
  same photos in a loop, with no application code around it, crashes the same way.
- **It depends on the input and on accumulation:**
  - real full-size photos in one process: crash after 3 or 4;
  - the same photos, one file per `node` process: no crash;
  - synthetic images in a loop: no crash.
- **The environments don't match.** The local dev container ran a current Node major.
  Production ran a much older one, and CI ran a third. The project pinned a 2020-era major of
  `sharp`, built and tested against the Node versions of that time.

## Likely cause (not yet proven)

The best explanation is a native addon several years and several Node majors older than the
runtime it was loaded into. Native addons link against Node's internals and a bundled image
library (libvips for `sharp`). Memory-heavy work, such as large decoded photos, rotation
buffers and repeated allocation, is a plausible place for an old addon on a new runtime to
fall over. Small synthetic images may never put enough pressure on it to show.

That fits every observation above, but nobody has confirmed it. Two ways to settle it:

- run the same loop on the Node major the addon was built for. If the crash disappears,
  the mismatch is the cause;
- upgrade `sharp` to a release that supports the current Node and run the loop again.

A native stack trace (a core dump opened in `gdb`, for example) would show exactly where
inside the addon or libvips it dies.

## Working around it

What works today, inside the mismatched container:

- Process **one real image per process** (`for f in *.jpg; do node process.js "$f"; done`)
  for bulk runs.
- Keep automated tests on synthetic images, which are stable, and run real-photo checks as
  separate invocations.

The likely real fix, if the cause above is confirmed: run the same Node major in dev, CI and
production, and upgrade the native addon to a release that supports it. That's worth doing
either way. Three different Node majors across three environments is a bug waiting to be found.

## What to take away

- **Exit code 139, no stack trace: suspect native code first.** Look for `sharp`, `bcrypt`,
  `canvas`, database drivers with C bindings, anything with a `binding.gyp` or prebuilt
  `.node` file.
- **Reproduce with the library alone** before reading your own code for the bug.
- **"Works for one, fails for many"** points to accumulated state: memory, handles, caches.
  Process-per-item is a crude but reliable way to prove it.
- **Pin your runtime as carefully as your dependencies.** An addon version is only safe
  together with the Node version it was built for.
