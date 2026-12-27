//! Designs a kilim from a repository name and a commit, and draws it.
//!
//! Anything that changes the output breaks the promise that a commit always
//! gives the same kilim; the `golden` test guards it.

use std::fmt::Write as _;

const WIDTH: usize = 48;
const HEIGHT: usize = 56;
/// Outer line, guard stripe, five rows of motif, inner line.
const BORDER: usize = 8;

/// Every SVG starts with this, so kilim can tell its own files from others.
pub(crate) const SVG_START: &str = "<svg data-generator=\"kilim\"";

type Rgb = [u8; 3];

/// Plant dye colours, ordered so that neighbours look alike.
const DYES: [Rgb; 8] = [
    [0x9e, 0x2b, 0x25], // madder
    [0xc4, 0x57, 0x2b], // brick
    [0xd1, 0x9a, 0x2e], // saffron
    [0x6b, 0x76, 0x38], // olive
    [0x2f, 0x73, 0x6b], // teal
    [0x27, 0x40, 0x6b], // indigo
    [0x5e, 0x2b, 0x4a], // aubergine
    [0x6e, 0x45, 0x2a], // walnut
];
const CREAMS: [Rgb; 3] = [[0xef, 0xe3, 0xc8], [0xe8, 0xd5, 0xab], [0xf3, 0xec, 0xde]];
const DARKS: [Rgb; 3] = [[0x24, 0x1a, 0x1a], [0x1b, 0x1f, 0x2e], [0x2e, 0x20, 0x18]];

/// A thread colour; its number is its place in the palette.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Thread {
    Ground,
    Dark,
    Cream,
    First,
    Second,
}
use Thread::{Cream, Dark, First, Ground, Second};

/// Border motifs, repeated outwards from the middle of each side. The top row
/// is the outer edge. `c` is cream, `g` is the ground colour, `.` is the band.
const BORDERS: [[&str; 5]; 5] = [
    // Running water (su yolu)
    ["cc....cc", "gcc..ccg", "g.cccc.g", "...cc...", "........"],
    // Wolf's mouth (kurt ağzı)
    ["cccccccc", ".cccccc.", "..cggc..", "...cc...", "........"],
    // Comb (tarak)
    ["........", ".ccccccc", ".c.c.c.c", ".c.c.c.c", "........"],
    // Eye (göz)
    ["...cc...", "..cggc..", ".cggggc.", "..cggc..", "...cc..."],
    // Hook (çengel)
    ["ccccc...", "c...c...", "c.c.c.cc", "c.ccc.c.", "c.....cc"],
];

/// Rings of the medallion from the outside in: `c` cream, `d` dark, `1` and
/// `2` the two accents. The core fills what is left.
const RINGS: [&str; 6] = ["cd1", "c1d", "d1c", "c12", "dc2", "c2d"];

/// The splitmix64 generator. Written out because the standard library does
/// not promise the same numbers in every Rust release.
struct Rng(u64);

impl Rng {
    /// Seeds the generator with the FNV-1a hash of `text`.
    fn new(text: &str) -> Self {
        Self(text.bytes().fold(0xcbf2_9ce4_8422_2325, |hash, byte| {
            (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3)
        }))
    }

    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        z ^ (z >> 31)
    }

    /// A number from 0 up to, but not including, `end`.
    fn below(&mut self, end: usize) -> usize {
        (self.next() >> 32) as usize % end
    }

    fn pick<T: Copy>(&mut self, items: &[T]) -> T {
        items[self.below(items.len())]
    }
}

/// A finished kilim.
pub(crate) struct Kilim {
    label: String,
    palette: [Rgb; 5],
    grid: Vec<Vec<Thread>>,
}

impl Kilim {
    /// Weaves the kilim of a repository at a commit. The name sets the
    /// colours, the commit sets the pattern.
    pub(crate) fn weave(name: &str, commit: &str) -> Self {
        let quarter = Design::new(&mut Rng::new(commit));
        let grid = (0..HEIGHT)
            .map(|y| {
                (0..WIDTH)
                    .map(|x| quarter.thread(x.min(WIDTH - 1 - x), y.min(HEIGHT - 1 - y)))
                    .collect()
            })
            .collect();
        Self {
            label: format!("{name} · {}", commit.get(..7).unwrap_or(commit)),
            palette: palette(&mut Rng::new(name)),
            grid,
        }
    }

    /// Draws the kilim for a 24-bit colour terminal, two rows of threads to a
    /// line of text.
    pub(crate) fn ansi(&self) -> String {
        let mut out = String::new();
        for rows in self.grid.chunks_exact(2) {
            let mut last = None;
            for pair in rows[0].iter().zip(&rows[1]) {
                if last != Some(pair) {
                    let [r, g, b] = self.palette[*pair.0 as usize];
                    let _ = write!(out, "\x1b[38;2;{r};{g};{b}");
                    let [r, g, b] = self.palette[*pair.1 as usize];
                    let _ = write!(out, ";48;2;{r};{g};{b}m");
                    last = Some(pair);
                }
                out.push('▀');
            }
            out.push_str("\x1b[0m\n");
        }
        let _ = writeln!(out, "{}", self.label);
        out
    }

    /// Draws the kilim as an SVG image, one path for each colour.
    pub(crate) fn svg(&self) -> String {
        let title = self
            .label
            .replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;");
        let mut out = format!(
            "{SVG_START} xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {WIDTH} {HEIGHT}\" \
             width=\"{}\" height=\"{}\" role=\"img\" shape-rendering=\"crispEdges\">\n\
             <title>Kilim: {title}</title>\n",
            WIDTH * 10,
            HEIGHT * 10,
        );
        for thread in [Ground, Dark, Cream, First, Second] {
            let [r, g, b] = self.palette[thread as usize];
            let _ = write!(out, "<path fill=\"#{r:02x}{g:02x}{b:02x}\" d=\"");
            for (y, row) in self.grid.iter().enumerate() {
                let mut x = 0;
                for run in row.chunk_by(|a, b| a == b) {
                    if run[0] == thread {
                        let _ = write!(out, "M{x} {y}h{0}v1h-{0}z", run.len());
                    }
                    x += run.len();
                }
            }
            out.push_str("\"/>\n");
        }
        out.push_str("</svg>\n");
        out
    }
}

/// Picks a ground, two accents that differ from it and from each other, a
/// cream and a dark, in the order of [`Thread`].
fn palette(rng: &mut Rng) -> [Rgb; 5] {
    let ground = rng.below(DYES.len());
    let mut accents = [
        DYES[(ground + 2 + rng.below(2)) % DYES.len()],
        DYES[(ground + 5 + rng.below(2)) % DYES.len()],
    ];
    if rng.below(2) == 0 {
        accents.reverse();
    }
    let [first, second] = accents;
    [
        DYES[ground],
        rng.pick(&DARKS),
        rng.pick(&CREAMS),
        first,
        second,
    ]
}

/// The choices a commit makes. They describe the top left quarter; the rest
/// is its mirror image.
struct Design {
    border: [&'static str; 5],
    guard: Thread,
    band: Thread,
    corner: usize,
    corner_fill: Thread,
    /// Half the medallion's width and height, in steps of two threads.
    size: (usize, usize),
    rings: &'static str,
    teeth: Option<Thread>,
    /// The colours of the core; the first is also the one around it.
    core: [Thread; 4],
    /// Two bits for each step of the core: which of its colours to use.
    bits: u64,
}

impl Design {
    fn new(rng: &mut Rng) -> Self {
        let (guard, band) = rng.pick(&[
            (First, Second),
            (Second, First),
            (First, Dark),
            (Second, Dark),
        ]);
        Self {
            border: rng.pick(&BORDERS),
            guard,
            band,
            corner: rng.pick(&[0, 3, 4, 5]),
            corner_fill: rng.pick(&[First, Second]),
            size: (rng.pick(&[7, 8]), rng.pick(&[8, 9, 10])),
            rings: rng.pick(&RINGS),
            teeth: rng.pick(&[None, Some(Cream), Some(Dark)]),
            core: rng.pick(&[
                [Ground, Cream, Dark, First],
                [First, Cream, Dark, Second],
                [Second, Cream, Dark, First],
            ]),
            bits: rng.next(),
        }
    }

    /// The thread `x` from the left edge and `y` from the top edge.
    fn thread(&self, x: usize, y: usize) -> Thread {
        // Distances from the middle, where every motif starts.
        let (cx, cy) = (WIDTH / 2 - 1 - x, HEIGHT / 2 - 1 - y);
        match x.min(y) {
            0 | 7 => Dark,
            1 => self.guard,
            2..BORDER if x < BORDER && y < BORDER => match x.abs_diff(4) + y.abs_diff(4) {
                0 => Ground,
                1 | 2 => Cream,
                _ => self.band,
            },
            depth @ 2..BORDER => {
                let row = self.border[depth - 2].as_bytes();
                // A side is two and a half motifs from middle to corner, so
                // it starts half a motif in and ends on a whole one.
                let along = if y < x { cx } else { cy + row.len() / 2 };
                match row[along % row.len()] {
                    b'c' => Cream,
                    b'g' => Ground,
                    _ => self.band,
                }
            }
            _ => self.field(cx, cy, (x - BORDER) / 2 + (y - BORDER) / 2),
        }
    }

    /// The thread inside the border; `corner` counts the steps from the
    /// field's corner.
    fn field(&self, cx: usize, cy: usize, corner: usize) -> Thread {
        if let Some(level) = level(cx, cy, self.size) {
            return match self.rings.as_bytes().get(level) {
                Some(b'c') => Cream,
                Some(b'd') => Dark,
                Some(b'1') => First,
                Some(_) => Second,
                // Inside three rings a core is at most 5 steps wide and 7 high, so
                // the shift stays below 64.
                None => self.core[(self.bits >> (2 * (cy / 2 * 5 + cx / 2)) & 3) as usize],
            };
        }
        if corner < self.corner {
            return self.corner_fill;
        }
        if corner == self.corner && self.corner > 0 {
            return Cream;
        }
        let outer = (self.size.0 + 1, self.size.1 + 1);
        match self.teeth {
            Some(thread) if cy / 2 % 2 == 0 && level(cx, cy, outer).is_some() => thread,
            _ => Ground,
        }
    }
}

/// How many steps inside a stepped diamond a thread is, or `None` outside it.
fn level(cx: usize, cy: usize, (width, height): (usize, usize)) -> Option<usize> {
    (width * height)
        .checked_sub(cx / 2 * height + cy / 2 * width + 1)
        .map(|inside| inside / height)
}

#[cfg(test)]
mod tests {
    use super::*;

    const COMMIT: &str = "edd0b76301f53408965727123b22dda616848ed8";

    /// If this fails, every kilim people have already saved would change.
    /// Update the number only when that is what you want.
    #[test]
    fn golden() {
        let svg = Kilim::weave("kilim", COMMIT).svg();
        assert_eq!(Rng::new(&svg).0, 0x144a_9d6d_cd98_4426);
    }

    #[test]
    fn the_name_sets_the_colours_and_the_commit_sets_the_pattern() {
        let kilim = Kilim::weave("kilim", COMMIT);
        let next = Kilim::weave("kilim", "80a1e1d266951ec6976d0ac748622e706984636f");
        assert_eq!(kilim.palette, next.palette);
        assert_ne!(kilim.grid, next.grid);

        let other = Kilim::weave("turna", COMMIT);
        assert_ne!(kilim.palette, other.palette);
        assert_eq!(kilim.grid, other.grid);
    }

    #[test]
    fn every_design_is_symmetric() {
        for commit in 0..500 {
            let grid = Kilim::weave("kilim", &commit.to_string()).grid;
            assert!(grid.iter().eq(grid.iter().rev()));
            assert!(grid.iter().all(|row| row.iter().eq(row.iter().rev())));
        }
    }

    #[test]
    fn a_name_cannot_break_the_svg() {
        let svg = Kilim::weave("a<b>&c", COMMIT).svg();
        assert!(svg.starts_with(SVG_START));
        assert!(svg.contains("<title>Kilim: a&lt;b&gt;&amp;c · edd0b76</title>"));
    }

    #[test]
    fn the_terminal_drawing_has_a_line_for_every_two_rows() {
        let text = Kilim::weave("kilim", COMMIT).ansi();
        assert_eq!(text.lines().count(), HEIGHT / 2 + 1);
        assert_eq!(text.matches('▀').count(), WIDTH * HEIGHT / 2);
        assert!(text.ends_with("kilim · edd0b76\n"));
    }
}
