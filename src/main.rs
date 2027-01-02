//! Weaves a kilim pattern from a git repository's name and commit

mod weave;

use std::fs;
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};

use clap::Parser;

use weave::Kilim;

/// Weaves a kilim pattern from a git repository's name and commit
#[derive(Parser)]
#[command(version, about)]
struct Cli {
    /// Save the kilim as an SVG file instead of showing it here.
    #[arg(long, value_name = "FILE")]
    svg: Option<PathBuf>,
}

/// Errors this program reports to the user.
#[derive(Debug, thiserror::Error)]
enum Error {
    #[error("could not run git: {0}")]
    GitNotRun(io::Error),
    #[error("{0}")]
    Git(String),
    #[error("this repository has no commits yet")]
    NoCommits,
    #[error("{} exists and was not made by kilim, so it was left alone", .0.display())]
    NotOurs(PathBuf),
    #[error("could not save {}: {}", .0.display(), .1)]
    Save(PathBuf, io::Error),
    #[error("could not show the kilim: {0}")]
    Show(io::Error),
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    match run(cli.svg.as_deref()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("error: {err}");
            ExitCode::FAILURE
        }
    }
}

fn run(svg: Option<&Path>) -> Result<(), Error> {
    let commit = match git(&["rev-parse", "--verify", "--quiet", "HEAD"]) {
        // With --quiet, git only stays silent when HEAD has no commit.
        Err(Error::Git(message)) if message.is_empty() => return Err(Error::NoCommits),
        result => result?,
    };
    let kilim = Kilim::weave(&find_name()?, &commit);
    if let Some(path) = svg {
        return save(path, &kilim.svg());
    }
    // Switches colours on in the classic Windows console. Without one, as in a pipe, there
    // is nothing to switch on.
    yansi::Condition::os_support();
    io::stdout()
        .write_all(kilim.ansi().as_bytes())
        .map_err(Error::Show)
}

/// The repository's name on its `origin`, so that every clone gets the same
/// colours, or the name of its folder when it has no `origin`.
fn find_name() -> Result<String, Error> {
    if let Ok(url) = git(&["config", "--get", "remote.origin.url"]) {
        return Ok(repo_name(&url));
    }
    // The common folder is the same in every worktree and exists in a bare
    // repository too.
    git(&["rev-parse", "--path-format=absolute", "--git-common-dir"]).map(|dir| repo_name(&dir))
}

/// The last part of a URL or path, without `.git`, in lower case.
fn repo_name(location: &str) -> String {
    let name = location
        .rsplit(['/', '\\', ':'])
        .find(|part| !matches!(*part, "" | "." | ".git"))
        .unwrap_or_default();
    name.strip_suffix(".git").unwrap_or(name).to_lowercase()
}

/// Runs a git command that only reads, and returns what it prints.
fn git(args: &[&str]) -> Result<String, Error> {
    let output = Command::new("git")
        .args(args)
        .output()
        .map_err(Error::GitNotRun)?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
    } else {
        let message = String::from_utf8_lossy(&output.stderr);
        Err(Error::Git(
            message.trim().trim_start_matches("fatal: ").to_owned(),
        ))
    }
}

/// Writes the SVG, but never over a file that kilim did not make.
fn save(path: &Path, svg: &str) -> Result<(), Error> {
    match fs::read(path) {
        Ok(old) if !old.starts_with(weave::SVG_START.as_bytes()) => {
            return Err(Error::NotOurs(path.to_owned()));
        }
        Err(err) if err.kind() != io::ErrorKind::NotFound => {
            return Err(Error::Save(path.to_owned(), err));
        }
        _ => {}
    }
    fs::write(path, svg).map_err(|err| Error::Save(path.to_owned(), err))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cli_definition_is_valid() {
        use clap::CommandFactory;
        Cli::command().debug_assert();
    }

    #[test]
    fn finds_the_name_in_every_kind_of_location() {
        for location in [
            "https://github.com/owner/Kilim.git",
            "https://github.com/owner/kilim/",
            "git@github.com:owner/kilim.git",
            "git@host:kilim.git",
            r"C:\work\kilim",
            "C:/work/kilim/.git",
            "C:/work/kilim/.",
            "/srv/git/kilim.git",
        ] {
            assert_eq!(repo_name(location), "kilim", "{location}");
        }
    }

    #[test]
    fn replaces_its_own_svg_but_no_other_file() {
        let path = std::env::temp_dir().join(format!("kilim-test-{}.svg", std::process::id()));
        let kilim = Kilim::weave("kilim", "abc1234").svg();

        fs::write(&path, "<svg>mine</svg>").unwrap();
        assert!(matches!(save(&path, &kilim), Err(Error::NotOurs(_))));
        assert_eq!(fs::read_to_string(&path).unwrap(), "<svg>mine</svg>");

        fs::remove_file(&path).unwrap();
        save(&path, &kilim).unwrap();
        save(&path, &kilim).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), kilim);
        fs::remove_file(&path).unwrap();
    }
}
