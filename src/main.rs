//! Weaves a kilim pattern from a git repository's name and commit

mod weave;

use std::io::{self, Write as _};
use std::process::{Command, ExitCode};

use clap::Parser;

use weave::Kilim;

/// Weaves a kilim pattern from a git repository's name and commit
#[derive(Parser)]
#[command(version, about)]
struct Cli {}

/// Errors this program reports to the user.
#[derive(Debug, thiserror::Error)]
enum Error {
    #[error("could not run git: {0}")]
    GitNotRun(io::Error),
    #[error("{0}")]
    Git(String),
    #[error("this repository has no commits yet")]
    NoCommits,
    #[error("could not show the kilim: {0}")]
    Show(io::Error),
}

fn main() -> ExitCode {
    Cli::parse();
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("error: {err}");
            ExitCode::FAILURE
        }
    }
}

fn run() -> Result<(), Error> {
    let commit = match git(&["rev-parse", "--verify", "--quiet", "HEAD"]) {
        // With --quiet, git only stays silent when HEAD has no commit.
        Err(Error::Git(message)) if message.is_empty() => return Err(Error::NoCommits),
        result => result?,
    };
    let kilim = Kilim::weave(&find_name()?, &commit);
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
}
