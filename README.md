# kilim

[![License](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)

Weaves a kilim pattern from a git repository's name and commit

The repository's name sets the colours and the commit sets the medallion and the border. The same commit always gives the same kilim, and a new commit gives a new pattern in the same colours.

It runs on your machine, needs only `git`, and changes nothing in the repository.

## Install

```sh
cargo install --locked --git https://github.com/yenilikci/kilim
```

## Usage

```sh
kilim    # show the kilim of the current commit
```

The terminal must support 24-bit colour, as most current ones do.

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
