// Tiger Rush 3D: the tiger's movement decision, compiled to WebAssembly.
// JS writes the map, noise sources and people into the shared buffers below, then calls `choose`.
// Map codes: 0 = blocked (building, water, rail, zoo), 1 = open (road, park, crate), 2 = barricade.
// Result packs x | y << 8 | jumped << 16. `jumped` = the tiger leapt over a barricade (panic only).

const W: i32 = 24;
const H: i32 = 15;
const N: usize = (W * H) as usize;

static mut TILES: [u8; N] = [0; N];
static mut PARKD: [f32; N] = [0.0; N];
static mut SRC: [f32; 32] = [0.0; 32]; // up to 8 noise sources: x, y, strength, radius
static mut PEOPLE: [f32; 64] = [0.0; 64]; // up to 32 residents: x, y
static mut SEED: u32 = 1;

#[no_mangle] pub extern "C" fn tiles_ptr() -> *mut u8 { unsafe { (*core::ptr::addr_of_mut!(TILES)).as_mut_ptr() } }
#[no_mangle] pub extern "C" fn parkd_ptr() -> *mut f32 { unsafe { (*core::ptr::addr_of_mut!(PARKD)).as_mut_ptr() } }
#[no_mangle] pub extern "C" fn src_ptr() -> *mut f32 { unsafe { (*core::ptr::addr_of_mut!(SRC)).as_mut_ptr() } }
#[no_mangle] pub extern "C" fn people_ptr() -> *mut f32 { unsafe { (*core::ptr::addr_of_mut!(PEOPLE)).as_mut_ptr() } }

fn rnd() -> f32 {
    unsafe { let mut s = SEED; s ^= s << 13; s ^= s >> 17; s ^= s << 5; SEED = s; (s >> 8) as f32 / 16_777_216.0 }
}
fn tile(x: i32, y: i32) -> u8 {
    if x < 0 || y < 0 || x >= W || y >= H { 0 } else { unsafe { TILES[(y * W + x) as usize] } }
}
fn dist(ax: f32, ay: f32, bx: f32, by: f32) -> f32 { ((ax - bx) * (ax - bx) + (ay - by) * (ay - by)).sqrt() }
fn noise(x: f32, y: f32, ns: usize) -> f32 {
    let mut n = 0.0;
    for i in 0..ns { unsafe {
        let (sx, sy, st, r) = (SRC[i * 4], SRC[i * 4 + 1], SRC[i * 4 + 2], SRC[i * 4 + 3]);
        let d = dist(x, y, sx, sy); if d < r { n += st * (1.0 - d / r); }
    } }
    n
}
fn people_near(x: i32, y: i32, np: usize) -> f32 {
    let mut c = 0.0;
    for i in 0..np { unsafe { if dist(PEOPLE[i * 2], PEOPLE[i * 2 + 1], x as f32 + 0.5, y as f32 + 0.5) < 1.6 { c += 1.0; } } }
    c
}

#[no_mangle]
pub extern "C" fn choose(tx: i32, ty: i32, px: i32, py: i32, stress: f32, bolt: i32, cx: i32, cy: i32,
                         bait_r: f32, bait_k: f32, ns: i32, np: i32, seed: u32) -> i32 {
    unsafe { SEED = if seed == 0 { 1 } else { seed }; }
    let (ns, np, bolting) = (ns.clamp(0, 8) as usize, np.clamp(0, 32) as usize, bolt != 0);
    let cands = [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)];
    let (mut bx, mut by, mut best) = (tx, ty, f32::INFINITY);
    let mut moved = false;
    for &(a, b) in cands.iter() {
        let (nx, ny, stay) = (tx + a, ty + b, a == 0 && b == 0);
        if !stay && tile(nx, ny) != 1 { continue; }
        if stay && bolting { continue; }
        let back = if nx == px && ny == py { 1.3 } else { 0.0 };
        let mut c = noise(nx as f32 + 0.5, ny as f32 + 0.5, ns) * 4.0 + back;
        if bolting { c += rnd() * 2.5; } else {
            c += unsafe { PARKD[(ny * W + nx) as usize] } * 0.28 + rnd() * (0.5 + stress / 55.0) + people_near(nx, ny, np) * 1.6;
            let dc = dist(nx as f32, ny as f32, cx as f32, cy as f32);
            if stress < 50.0 && dc < bait_r { c -= (bait_r - dc) * bait_k; }
            if nx == cx && ny == cy { c += if stress < 50.0 { -5.0 } else { 60.0 }; }
            if stay { c += if tile(tx, ty) == 1 && unsafe { PARKD[(ty * W + tx) as usize] } == 0.0 { -0.1 } else { 0.85 }; }
        }
        if c < best { best = c; bx = nx; by = ny; moved = !stay; }
    }
    // Panic + boxed in: leap over an adjacent barricade onto the open tile behind it, away from the noise.
    if bolting && !moved {
        let mut jbest = f32::INFINITY; let mut found = false;
        for &(a, b) in cands[1..].iter() {
            if tile(tx + a, ty + b) != 2 || tile(tx + 2 * a, ty + 2 * b) != 1 { continue; }
            let (lx, ly) = (tx + 2 * a, ty + 2 * b);
            let c = noise(lx as f32 + 0.5, ly as f32 + 0.5, ns) * 4.0 + people_near(lx, ly, np) * 3.0 + rnd() * 1.5;
            if c < jbest { jbest = c; bx = lx; by = ly; found = true; }
        }
        if found { return bx | (by << 8) | (1 << 16); }
        return tx | (ty << 8);
    }
    bx | (by << 8)
}
