# kilim

[![License](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)

Weaves a kilim pattern from a git repository's name and commit

<img src="example.svg" alt="A kilim with a stepped diamond medallion and a patterned border" width="240">

The repository's name sets the colours and the commit sets the medallion and the border. The same commit always gives the same kilim, and a new commit gives a new pattern in the same colours.

It runs on your machine, needs only `git`, and changes nothing in the repository: the one file it writes is the SVG you ask for.

Works on Windows. The code should work on Linux and macOS too, but nobody has tried it there yet.

## Install

You need git and Rust ([rustup](https://rustup.rs) installs it):

```sh
cargo install --locked kilim
```

## Usage

```sh
kilim                    # show the kilim of the current commit
kilim --svg kilim.svg    # save it as an SVG file instead
```

The terminal must support 24-bit colour, as most current ones do. If it doesn't, use `--svg`.

`--svg` replaces an older kilim, but never a file that kilim did not make.

### In a README or release notes

For a release, check out the tag, save the SVG and attach it to the release.

A kilim committed to the repository is always one commit behind, because committing it makes a new commit.

### Where the name comes from

From the address of the `origin` remote, so every clone gets the same colours. Without an `origin`, it is the name of the repository's folder. Renaming either one changes the colours.

## Development

Requires [rustup](https://rustup.rs). The toolchain version comes from `rust-toolchain.toml`.

```sh
cargo fmt --all
scripts/check.sh   # every check; it says what to install if a tool is missing
```

On Windows, run the script from Git Bash. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

## Security

Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

Licensed under either of

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE) or <https://www.apache.org/licenses/LICENSE-2.0>)
- MIT license ([LICENSE-MIT](LICENSE-MIT) or <https://opensource.org/licenses/MIT>)

at your option.

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in the work by you, as defined in the Apache-2.0 license, shall be dual licensed as above, without any additional terms or conditions.
