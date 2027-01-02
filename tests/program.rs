//! Runs the program in small repositories.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

/// An empty folder that is in no repository.
fn folder(name: &str) -> PathBuf {
    let folder = Path::new(env!("CARGO_TARGET_TMPDIR")).join(name);
    let _ = fs::remove_dir_all(&folder);
    fs::create_dir_all(&folder).unwrap();
    folder
}

fn run(program: &str, folder: &Path, args: &[&str]) -> Output {
    Command::new(program)
        .args(args)
        .current_dir(folder)
        // Without this, git finds the repository of kilim itself.
        .env("GIT_CEILING_DIRECTORIES", env!("CARGO_TARGET_TMPDIR"))
        .env("GIT_AUTHOR_DATE", "2026-01-01T00:00:00Z")
        .env("GIT_COMMITTER_DATE", "2026-01-01T00:00:00Z")
        .output()
        .unwrap()
}

fn kilim(folder: &Path, args: &[&str]) -> Output {
    run(env!("CARGO_BIN_EXE_kilim"), folder, args)
}

fn git(folder: &Path, args: &[&str]) {
    let output = run("git", folder, args);
    assert!(output.status.success(), "{output:?}");
}

/// A repository with one commit, which is the same each time.
fn repository(name: &str) -> PathBuf {
    let folder = folder(name);
    git(&folder, &["init", "--quiet"]);
    git(&folder, &["config", "user.name", "Someone"]);
    git(&folder, &["config", "user.email", "someone@example.com"]);
    git(&folder, &["config", "commit.gpgsign", "false"]);
    git(
        &folder,
        &["commit", "--quiet", "--allow-empty", "--message", "Start"],
    );
    folder
}

fn shown(output: &Output) -> &[u8] {
    assert!(output.status.success(), "{output:?}");
    &output.stdout
}

fn error(output: &Output) -> String {
    assert!(!output.status.success(), "{output:?}");
    assert!(output.stdout.is_empty(), "{output:?}");
    String::from_utf8_lossy(&output.stderr).into_owned()
}

#[test]
fn shows_the_kilim_of_a_repository() {
    let first = repository("shown");
    let kilim_of_first = kilim(&first, &[]);
    assert!(shown(&kilim_of_first).starts_with(b"\x1b["));

    // The same commit in a folder with another name has other colours, unless
    // both have the same origin.
    let second = repository("shown-too");
    assert_ne!(shown(&kilim(&second, &[])), shown(&kilim_of_first));
    for folder in [&first, &second] {
        git(
            folder,
            &["remote", "add", "origin", "https://example.com/a/rug.git"],
        );
    }
    assert_eq!(shown(&kilim(&second, &[])), shown(&kilim(&first, &[])));
}

#[test]
fn saves_only_over_its_own_files() {
    let folder = repository("saved");
    let file = folder.join("kilim.svg");
    assert_eq!(shown(&kilim(&folder, &["--svg", "kilim.svg"])), b"");
    let svg = fs::read_to_string(&file).unwrap();
    assert!(svg.starts_with("<svg"), "{svg}");
    shown(&kilim(&folder, &["--svg", "kilim.svg"]));
    assert_eq!(fs::read_to_string(&file).unwrap(), svg);

    fs::write(&file, "<svg>mine</svg>").unwrap();
    let message = error(&kilim(&folder, &["--svg", "kilim.svg"]));
    assert!(message.contains("was not made by kilim"), "{message}");
    assert_eq!(fs::read_to_string(&file).unwrap(), "<svg>mine</svg>");

    for place in [".", "missing/kilim.svg"] {
        let message = error(&kilim(&folder, &["--svg", place]));
        assert!(message.contains("could not save"), "{message}");
    }
}

#[test]
fn says_what_is_missing() {
    let folder = folder("empty");
    let message = error(&kilim(&folder, &[]));
    assert!(message.contains("not a git repository"), "{message}");

    git(&folder, &["init", "--quiet"]);
    let message = error(&kilim(&folder, &[]));
    assert!(message.contains("no commits yet"), "{message}");

    let output = Command::new(env!("CARGO_BIN_EXE_kilim"))
        .current_dir(&folder)
        .env("PATH", "")
        .output()
        .unwrap();
    let message = error(&output);
    assert!(message.contains("could not run git"), "{message}");
}
