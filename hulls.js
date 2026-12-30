.pragma library

// Hulls for hidden-line drawing: original ships first, then NASA vehicles. x points forward, y up, about
// 2.4 units long. Each is { points: [[x, y, z]], faces: [{ ids, open }],
// lines: [[a, b]] }. Faces are wound to face outwards; open ones show both sides.

const TAU = 2 * Math.PI

function hull() {
  const h = { points: [], faces: [], lines: [] }
  h.point = function(x, y, z) { h.points.push([x, y, z]); return h.points.length - 1 }
  h.line = function(a, b) { h.lines.push([h.point(a[0], a[1], a[2]), h.point(b[0], b[1], b[2])]) }
  // A long line in short pieces, so each piece is hidden or shown on its own.
  h.strut = function(a, b, pieces) {
    const at = function(t) { return [0, 1, 2].map(function(k) { return a[k] + (b[k] - a[k]) * t }) }
    for (let i = 0; i < pieces; i++) h.line(at(i / pieces), at((i + 1) / pieces))
  }
  // With an inside point the face is wound to look away from it.
  h.face = function(ids, inside) {
    if (inside) {
      const n = [0, 0, 0], c = [0, 0, 0]
      ids.forEach(function(id, i) {
        const p = h.points[id], q = h.points[ids[(i + 1) % ids.length]]
        n[0] += (p[1] - q[1]) * (p[2] + q[2])
        n[1] += (p[2] - q[2]) * (p[0] + q[0])
        n[2] += (p[0] - q[0]) * (p[1] + q[1])
        for (let k = 0; k < 3; k++) c[k] += p[k] / ids.length
      })
      if (n[0] * (c[0] - inside[0]) + n[1] * (c[1] - inside[1]) + n[2] * (c[2] - inside[2]) < 0) ids = ids.slice().reverse()
    }
    h.faces.push({ ids: ids, open: !inside })
  }
  h.plate = function(corners) { h.face(corners.map(function(p) { return h.point(p[0], p[1], p[2]) })) }
  // A body along x through sections [x, radius]. o: n sides, y, z, squash
  // (height against width), turn, open (a shell without ends).
  h.loft = function(sections, o) {
    const n = o.n || 8, y = o.y || 0, z = o.z || 0, squash = o.squash || 1, turn = o.turn === undefined ? 0.5 : o.turn
    const rings = sections.map(function(s) {
      const ids = []
      for (let i = 0; i < n; i++) {
        const t = (i + turn) * TAU / n
        ids.push(h.point(s[0], y + s[1] * squash * Math.sin(t), z + s[1] * Math.cos(t)))
      }
      return ids
    })
    for (let k = 0; k + 1 < rings.length; k++)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        h.face([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]],
          o.open ? null : [(sections[k][0] + sections[k + 1][0]) / 2, y, z])
      }
    if (!o.open) {
      const last = sections.length - 1
      h.face(rings[0], [sections[1][0], y, z])
      h.face(rings[last], [sections[last - 1][0], y, z])
    }
  }
  h.box = function(x, y, z, l, t, w) {
    const v = []
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) v.push(h.point(x + a * l / 2, y + b * t / 2, z + c * w / 2))
    for (const f of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]])
      h.face(f.map(function(i) { return v[i] }), [x, y, z])
  }
  // An open lattice beam with a square section and one diagonal a side.
  h.truss = function(x0, x1, r, bays) {
    const c = [[r, r], [r, -r], [-r, -r], [-r, r]], step = (x1 - x0) / bays
    for (let i = 0; i <= bays; i++) for (let k = 0; k < 4; k++) {
      const x = x0 + i * step, a = c[k], b = c[(k + 1) % 4]
      h.line([x, a[0], a[1]], [x, b[0], b[1]])
      if (i === bays) continue
      h.line([x, a[0], a[1]], [x + step, a[0], a[1]])
      h.line([x, a[0], a[1]], [x + step, b[0], b[1]])
    }
  }
  h.nozzle = function(x, y, z, r, l) {
    h.loft([[x, r * 0.45], [x - l * 0.4, r * 0.72], [x - l, r]], { n: 10, y: y, z: z, open: true })
  }
  // A shallow bowl on a short mast; way is 1 for forward, -1 for back.
  h.dish = function(x, y, z, r, way) {
    h.loft([[x, r * 0.15], [x + way * r * 0.25, r * 0.65], [x + way * r * 0.6, r]], { n: 10, y: y, z: z, open: true })
    h.line([x, y, z], [x + way * r, y, z])
  }
  return h
}

// Three clusters of ore drums clamped round a lattice spine.
function freighter() {
  const h = hull()
  h.truss(-0.86, 0.78, 0.075, 14)
  for (const x of [-0.6, -0.06, 0.48])
    for (let k = 0; k < 3; k++) {
      const t = TAU / 4 + k * TAU / 3, y = 0.31 * Math.sin(t), z = 0.31 * Math.cos(t)
      h.loft([[x - 0.23, 0.11], [x - 0.19, 0.17], [x - 0.07, 0.17], [x + 0.07, 0.17], [x + 0.19, 0.17], [x + 0.23, 0.11]], { n: 10, y: y, z: z })
      for (const dx of [-0.13, 0.13]) h.line([x + dx, y * 0.2, z * 0.2], [x + dx, y * 0.5, z * 0.5])
      h.box(x + 0.245, y, z, 0.03, 0.07, 0.07)
    }
  // Bridge: a blunt block with a window band, side locks and a mast.
  h.loft([[0.78, 0.13], [0.84, 0.21], [0.98, 0.24], [1.08, 0.22], [1.2, 0.12]], { n: 8, squash: 0.85 })
  for (const z of [-0.075, -0.025, 0.025, 0.075]) h.line([1.105, 0.165, z], [1.165, 0.12, z])
  for (const side of [-1, 1]) {
    h.box(0.92, 0, side * 0.25, 0.13, 0.12, 0.07)
    h.box(0.92, 0, side * 0.3, 0.08, 0.07, 0.03)
  }
  h.box(0.92, 0.23, 0, 0.12, 0.06, 0.12)
  h.strut([0.9, 0.26, 0], [0.9, 0.46, 0], 3)
  h.line([0.9, 0.4, -0.06], [0.9, 0.4, 0.06])
  h.line([0.9, 0.45, -0.035], [0.9, 0.45, 0.035])
  h.dish(0.97, 0.31, 0, 0.055, 1)
  // Engine block with radiators, tanks and four bells.
  h.loft([[-1.04, 0.2], [-0.98, 0.24], [-0.9, 0.24], [-0.84, 0.13]], { n: 8 })
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    h.nozzle(-1.03, a * 0.1, b * 0.1, 0.09, 0.19)
    h.plate([[-1.02, a * 0.17, b * 0.17], [-0.9, a * 0.17, b * 0.17], [-0.93, a * 0.36, b * 0.36], [-1.08, a * 0.36, b * 0.36]])
    h.line([-0.98, a * 0.17, b * 0.17], [-1.03, a * 0.36, b * 0.36])
    h.line([-0.94, a * 0.17, b * 0.17], [-0.98, a * 0.36, b * 0.36])
  }
  return h
}

// A slender plated spindle that carries three swept, ribbed sails.
function cruiser() {
  const h = hull()
  h.loft([[-1.0, 0.075], [-0.9, 0.11], [-0.72, 0.145], [-0.52, 0.165], [-0.3, 0.18], [-0.08, 0.19], [0.14, 0.185],
    [0.36, 0.165], [0.56, 0.135], [0.76, 0.1], [0.94, 0.06], [1.1, 0.02]], { n: 12 })
  h.strut([1.1, 0, 0], [1.28, 0, 0], 2)
  h.line([1.18, -0.035, 0], [1.18, 0.035, 0])
  h.line([1.18, 0, -0.035], [1.18, 0, 0.035])
  for (let k = 0; k < 3; k++) {
    const t = TAU / 4 + k * TAU / 3, s = Math.sin(t), c = Math.cos(t)
    const at = function(x, r) { return [x, r * s, r * c] }
    // Each sail is a grid of panels between a leading and a trailing edge.
    const lead = [[0.34, 0.18], [0.02, 0.36], [-0.32, 0.54], [-0.7, 0.7], [-1.1, 0.8]]
    const trail = [[-0.74, 0.14], [-0.78, 0.28], [-0.84, 0.43], [-0.95, 0.6], [-1.16, 0.78]]
    const spot = function(i, j) { return at(lead[i][0] + (trail[i][0] - lead[i][0]) * j / 4, lead[i][1] + (trail[i][1] - lead[i][1]) * j / 4) }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) h.plate([spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)])
    // Fairing at the root of the sail.
    h.loft([[-0.7, 0.012], [-0.5, 0.04], [0.1, 0.045], [0.34, 0.012]], { n: 6, y: 0.19 * s, z: 0.19 * c })
    // Window rows and an engine bell between the sails.
    const u = t + TAU / 6, us = Math.sin(u), uc = Math.cos(u)
    for (let i = 0; i < 9; i++) {
      const x = -0.42 + i * 0.085, r = 0.196
      h.line([x, r * us, r * uc], [x + 0.045, r * us, r * uc])
    }
    h.box(-0.62, 0.17 * us, 0.17 * uc, 0.14, 0.05, 0.05)
    h.nozzle(-0.94, 0.075 * us, 0.075 * uc, 0.06, 0.17)
  }
  // Canopy.
  h.loft([[0.36, 0.02], [0.46, 0.06], [0.6, 0.055], [0.74, 0.015]], { n: 8, y: 0.12 })
  return h
}

// Two long braced prongs in front of a drive hoop.
function runner() {
  const h = hull()
  for (const side of [-1, 1]) {
    const z = side * 0.3
    h.loft([[-0.78, 0.06], [-0.66, 0.1], [-0.46, 0.13], [-0.24, 0.13], [-0.02, 0.12], [0.2, 0.105], [0.42, 0.09],
      [0.64, 0.07], [0.86, 0.05], [1.06, 0.025], [1.14, 0.008]], { n: 8, z: z, squash: 0.75 })
    h.strut([1.14, 0, z], [1.28, 0, z], 2)
    for (let i = 0; i < 8; i++) h.line([-0.4 + i * 0.1, 0.045, z + side * 0.118], [-0.35 + i * 0.1, 0.045, z + side * 0.118])
    h.plate([[-0.62, 0.07, z], [-0.3, 0.09, z], [-0.46, 0.27, z], [-0.64, 0.27, z]])
    h.line([-0.52, 0.075, z], [-0.58, 0.27, z])
    h.box(0.02, -0.1, z, 0.22, 0.05, 0.09)
  }
  // Cross braces between the prongs.
  for (const x of [0.12, 0.34, 0.56]) h.strut([x, 0, -0.24], [x, 0, 0.24], 4)
  h.strut([0.12, 0, -0.22], [0.34, 0, 0.22], 4)
  h.strut([0.56, 0, -0.24], [0.34, 0, 0.22], 4)
  // Command body with a canopy and two wing roots.
  h.loft([[-0.8, 0.07], [-0.62, 0.15], [-0.38, 0.17], [-0.16, 0.13], [0.04, 0.03]], { n: 8, squash: 0.9 })
  h.loft([[-0.42, 0.02], [-0.34, 0.07], [-0.2, 0.06], [-0.1, 0.015]], { n: 6, y: 0.12 })
  for (const side of [-1, 1]) h.box(-0.44, 0, side * 0.18, 0.22, 0.04, 0.12)
  // The hoop: a square-section ring with spokes and guide vanes.
  const n = 28, ring = []
  for (let i = 0; i < n; i++) {
    const t = i * TAU / n, s = Math.sin(t), c = Math.cos(t)
    ring.push([[-0.84, 0.54], [-1.04, 0.5], [-1.04, 0.42], [-0.84, 0.44]].map(function(p) { return h.point(p[0], p[1] * s, p[1] * c) }))
  }
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], t = (i + 0.5) * TAU / n
    for (let k = 0; k < 4; k++) h.face([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], [-0.94, 0.475 * Math.sin(t), 0.475 * Math.cos(t)])
  }
  for (let k = 0; k < 6; k++) {
    const t = k * TAU / 6, s = Math.sin(t), c = Math.cos(t)
    h.plate([[-0.72, 0.09 * s, 0.09 * c], [-0.86, 0.44 * s, 0.44 * c], [-1.0, 0.43 * s, 0.43 * c], [-0.8, 0.06 * s, 0.06 * c]])
    h.box(-0.93, 0.56 * s, 0.56 * c, 0.13, 0.06, 0.06)
  }
  h.nozzle(-0.8, 0, 0, 0.1, 0.18)
  return h
}

// A box kite: two open frames of gridded panels on a keel, with a sensor boom.
function surveyor() {
  const h = hull()
  const cell = function(x0, x1, r, along, across) {
    const c = [[0, r], [r, 0], [0, -r], [-r, 0]]
    for (let k = 0; k < 4; k++) {
      const a = c[k], b = c[(k + 1) % 4]
      const at = function(i, j) { const u = j / across; return [x0 + (x1 - x0) * i / along, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] }
      for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) h.plate([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)])
      h.box((x0 + x1) / 2, a[0], a[1], x1 - x0 + 0.06, 0.035, 0.035)
      // Spokes to the keel.
      for (const x of [x0, x1]) h.strut([x, a[0] * 0.08, a[1] * 0.08], [x, a[0], a[1]], 4)
    }
    return c
  }
  const rear = cell(-1.05, -0.5, 0.64, 3, 6), fore = cell(0.3, 0.7, 0.48, 2, 5)
  for (let k = 0; k < 4; k++) h.strut([-0.5, rear[k][0], rear[k][1]], [0.3, fore[k][0], fore[k][1]], 6)
  h.truss(-1.05, -0.36, 0.035, 9)
  h.truss(0.2, 0.7, 0.035, 6)
  // Crew pod with a window belt, locks and an engine cluster.
  h.loft([[-0.36, 0.07], [-0.28, 0.15], [-0.16, 0.19], [-0.02, 0.19], [0.1, 0.15], [0.2, 0.06]], { n: 10 })
  for (let i = 0; i < 10; i++) {
    const t = i * TAU / 10
    h.line([-0.12, 0.192 * Math.sin(t), 0.192 * Math.cos(t)], [-0.06, 0.192 * Math.sin(t), 0.192 * Math.cos(t)])
  }
  h.box(-0.09, 0.21, 0, 0.1, 0.06, 0.1)
  h.dish(-0.05, 0.3, 0, 0.09, 1)
  h.line([-0.09, 0.24, 0], [-0.05, 0.3, 0])
  h.nozzle(-1.05, 0, 0, 0.08, 0.16)
  // Sensor boom with loops of falling size.
  h.strut([0.7, 0, 0], [1.3, 0, 0], 6)
  for (const s of [[0.84, 0.13], [0.98, 0.1], [1.1, 0.07], [1.2, 0.045]])
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10, b = (i + 1) * TAU / 10
      h.line([s[0], s[1] * Math.sin(a), s[1] * Math.cos(a)], [s[0], s[1] * Math.sin(b), s[1] * Math.cos(b)])
      if (i % 5 === 0) h.line([s[0], 0, 0], [s[0], s[1] * Math.sin(a), s[1] * Math.cos(a)])
    }
  return h
}

// Five thick square decks stacked like an hourglass round an open square
// shaft, joined by pillars. Antennas all round; nothing shows how it moves.
function hive() {
  const h = hull(), pitch = 0.19, size = 0.18, thick = 0.17, gap = 0.3
  const reach = [4, 3, 2, 3, 4]
  reach.forEach(function(n, deck) {
    const y = (deck - 2) * gap
    for (let row = -n; row <= n; row++) for (let col = -n; col <= n; col++) {
      if (Math.max(Math.abs(row), Math.abs(col)) < 2) continue
      const x = row * pitch, z = col * pitch, mark = (row * 5 + col * 3 + deck * 2 + 60) % 5
      h.box(x, y, z, size, thick, size)
      // Hatches and window slits on the outer walls.
      for (const w of [[row, 0], [0, col]]) {
        if (Math.abs(w[0] + w[1]) < n) continue
        const sx = Math.sign(w[0]), sz = Math.sign(w[1]), o = size / 2 + 0.004
        const at = function(u, v) { return [x + sx * o + (sx ? 0 : u), y + v, z + sz * o + (sz ? 0 : u)] }
        if (mark < 2) {
          const c = [[0.045, 0.04], [0.045, -0.04], [-0.045, -0.04], [-0.045, 0.04]]
          for (let k = 0; k < 4; k++) h.line(at(c[k][0], c[k][1]), at(c[(k + 1) % 4][0], c[(k + 1) % 4][1]))
        } else if (mark < 4) for (const v of [-0.03, 0.03]) h.line(at(-0.055, v), at(0.055, v))
      }
    }
    // Pillars up to the next deck, at the corners and the middle of each side.
    if (deck < 4) for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2])
      if (a || b) h.box(a * pitch, y + gap / 2, b * pitch, 0.08, gap - thick, 0.08)
  })
  // Masts above and below: [x cell, z cell, length, cross bars].
  for (const up of [-1, 1])
    for (const m of [[-4, -4, 0.3, 2], [4, 3, 0.4, 3], [-3, 4, 0.2, 1], [0, -4, 0.24, 1], [3, -3, 0.16, 0], [-4, 1, 0.34, 2], [2, 4, 0.14, 0]]) {
      const x = m[0] * pitch * up, z = m[1] * pitch, y = up * (2 * gap + thick / 2), tip = m[2] * (up > 0 ? 1 : 0.6)
      h.box(x, y + up * 0.015, z, 0.08, 0.03, 0.08)
      h.strut([x, y + up * 0.03, z], [x, y + up * tip, z], 3)
      for (let k = 0; k < m[3]; k++) {
        const v = y + up * (tip - 0.03 - k * 0.05), w = 0.03 + k * 0.02
        h.line([x - w, v, z], [x + w, v, z])
        h.line([x, v, z - w], [x, v, z + w])
      }
    }
  // Whips from the waist and dishes on two walls.
  for (const side of [-1, 1]) {
    for (const z of [-2, 0, 2]) h.strut([side * 0.47, 0.03, z * pitch], [side * (0.72 + 0.06 * z), 0.03, z * pitch], 3)
    for (const x of [-1, 2]) h.strut([x * pitch, -0.03, side * 0.47], [x * pitch, -0.03, side * (0.7 + 0.05 * x)], 3)
    for (const d of [[0.6, -2, 0.09, 4], [-0.3, 2, 0.08, 3]]) {
      const x = side * (d[3] * pitch + size / 2)
      h.line([x, d[0], d[1] * pitch], [x + side * 0.07, d[0], d[1] * pitch])
      h.dish(x + side * 0.07, d[0], d[1] * pitch, d[2], side)
    }
  }
  return h
}

// A small survey probe, for the user's own files.
function probe() {
  const h = hull()
  h.loft([[-0.36, 0.2], [-0.28, 0.27], [-0.1, 0.27], [0.1, 0.27], [0.28, 0.27], [0.36, 0.2]], { n: 8 })
  h.dish(0.38, 0, 0, 0.42, 1)
  for (const a of [0, 1, 2]) h.line([0.63, 0.28 * Math.sin(a * TAU / 3), 0.28 * Math.cos(a * TAU / 3)], [0.86, 0, 0])
  for (const side of [-1, 1]) {
    h.strut([0, 0, side * 0.27], [0, 0, side * 0.42], 2)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const z = side * (0.42 + i * 0.16), x = -0.17 + j * 0.17
      h.plate([[x, 0, z], [x + 0.17, 0, z], [x + 0.17, 0, z + side * 0.16], [x, 0, z + side * 0.16]])
    }
  }
  h.box(0, 0.29, 0, 0.2, 0.06, 0.16)
  h.strut([-0.2, 0.25, 0], [-0.5, 0.62, 0], 4)
  h.strut([-0.2, -0.25, 0], [-0.5, -0.62, 0], 4)
  h.nozzle(-0.35, 0, 0, 0.13, 0.2)
  return h
}

// NASA vehicles, simplified from their real shapes. An upright rocket is built
// along x like every body and then stood up.
function stand(h) {
  h.points = h.points.map(function(p) { return [-p[1], p[0], p[2]] })
  return h
}
// A ring of light struts, for hoops and rims.
function hoop(h, x, r, n, y, z) {
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, b = (i + 1) * TAU / n
    h.line([x, y + r * Math.sin(a), z + r * Math.cos(a)], [x, y + r * Math.sin(b), z + r * Math.cos(b)])
  }
}
// A flat solar wing in cells, from one corner along two directions.
function wing(h, corner, along, across, n, m) {
  const at = function(i, j) { return [0, 1, 2].map(function(k) { return corner[k] + along[k] * i / n + across[k] * j / m }) }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) h.plate([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)])
}
// A closed wedge between an upper and a lower outline of the same length.
function slab(h, outline, thick) {
  const n = outline.length, mid = [0, 0, 0]
  outline.forEach(function(p) { for (let k = 0; k < 3; k++) mid[k] += p[k] / n })
  const top = outline.map(function(p) { return h.point(p[0], p[1] + thick / 2, p[2]) })
  const low = outline.map(function(p) { return h.point(p[0], p[1] - thick / 2, p[2]) })
  h.face(top, mid)
  h.face(low, mid)
  for (let i = 0; i < n; i++) h.face([top[i], top[(i + 1) % n], low[(i + 1) % n], low[i]], mid)
}

// The orbiter: rounded nose, payload bay, double delta wing, tail and engines.
function shuttle() {
  const h = hull()
  h.loft([[-0.86, 0.19], [-0.6, 0.2], [-0.3, 0.2], [0, 0.2], [0.3, 0.2], [0.56, 0.2], [0.74, 0.175], [0.9, 0.125], [1.02, 0.065], [1.07, 0.02]], { n: 12, squash: 0.95 })
  for (const side of [-1, 1]) {
    // Double delta, in two spans.
    slab(h, [[0.52, -0.13, side * 0.17], [-0.12, -0.13, side * 0.32], [-0.8, -0.13, side * 0.32], [-0.8, -0.13, side * 0.17]], 0.05)
    slab(h, [[-0.12, -0.13, side * 0.32], [-0.58, -0.12, side * 0.78], [-0.76, -0.12, side * 0.78], [-0.8, -0.13, side * 0.32]], 0.035)
    h.line([-0.68, -0.1, side * 0.33], [-0.69, -0.1, side * 0.77])
    // Payload bay door edges and the engine pods by the tail.
    for (let i = 0; i < 8; i++) h.line([-0.5 + i * 0.12, 0.165, side * 0.115], [-0.38 + i * 0.12, 0.165, side * 0.115])
    h.loft([[-0.98, 0.06], [-0.86, 0.085], [-0.68, 0.08], [-0.52, 0.02]], { n: 8, y: 0.17, z: side * 0.12 })
    h.nozzle(-0.97, 0.16, side * 0.12, 0.045, 0.07)
    h.nozzle(-0.86, -0.06, side * 0.095, 0.085, 0.17)
    // Cockpit windows.
    h.line([0.8, 0.135, side * 0.02], [0.86, 0.105, side * 0.02])
    h.line([0.8, 0.125, side * 0.07], [0.86, 0.095, side * 0.06])
    h.line([0.8, 0.135, side * 0.02], [0.8, 0.125, side * 0.07])
    h.line([0.86, 0.105, side * 0.02], [0.86, 0.095, side * 0.06])
  }
  for (const x of [-0.5, -0.02, 0.46]) h.line([x, 0.195, -0.09], [x, 0.195, 0.09])
  h.nozzle(-0.86, 0.09, 0, 0.085, 0.17)
  h.plate([[-0.5, 0.18, 0], [-0.86, 0.62, 0], [-1.04, 0.62, 0], [-0.86, 0.18, 0]])
  h.line([-0.76, 0.18, 0], [-0.97, 0.62, 0])
  h.box(-0.93, -0.17, 0, 0.14, 0.02, 0.3)
  return h
}

// The Space Launch System: core stage, two boosters, upper stage and Orion.
function sls() {
  const h = hull()
  h.loft([[-1.1, 0.13], [-0.85, 0.13], [-0.6, 0.13], [-0.35, 0.13], [-0.1, 0.13], [0.15, 0.13], [0.4, 0.13], [0.54, 0.085], [0.74, 0.085], [0.8, 0.075], [0.86, 0.075], [0.95, 0.035], [0.97, 0.015]], { n: 12 })
  h.strut([0.97, 0, 0], [1.2, 0, 0], 3)
  for (let k = 0; k < 4; k++) {
    const t = TAU / 8 + k * TAU / 4
    h.line([0.95, 0.03 * Math.sin(t), 0.03 * Math.cos(t)], [1.05, 0, 0])
    h.nozzle(-1.1, 0.07 * Math.sin(t), 0.07 * Math.cos(t), 0.05, 0.1)
  }
  for (const side of [-1, 1]) {
    h.loft([[-1.14, 0.075], [-1.06, 0.058], [-0.82, 0.058], [-0.58, 0.058], [-0.34, 0.058], [-0.1, 0.058], [0.12, 0.058], [0.24, 0.012]], { n: 10, z: side * 0.2 })
    h.nozzle(-1.13, 0, side * 0.2, 0.06, 0.09)
    for (const x of [-0.95, 0.05]) h.line([x, 0.02, side * 0.125], [x, 0.02, side * 0.145])
  }
  return stand(h)
}

// The rover: body, six wheels on rocker arms, camera mast, arm and power source.
function perseverance() {
  const h = hull()
  h.box(0, 0.06, 0, 1.0, 0.24, 0.62)
  h.box(0.05, 0.2, 0, 0.8, 0.03, 0.5)
  h.box(-0.66, 0.16, 0, 0.3, 0.2, 0.24)
  for (const z of [-0.17, -0.06, 0.06, 0.17]) h.plate([[-0.52, 0.08, z], [-0.8, 0.08, z], [-0.86, 0.3, z], [-0.52, 0.3, z]])
  for (const side of [-1, 1]) {
    const z = side * 0.52
    for (const x of [-0.62, 0.02, 0.64]) {
      const n = 14, a = [], b = []
      for (let i = 0; i < n; i++) {
        const t = i * TAU / n, px = x + 0.17 * Math.cos(t), py = -0.42 + 0.17 * Math.sin(t)
        a.push(h.point(px, py, z - 0.09)); b.push(h.point(px, py, z + 0.09))
      }
      h.face(a, [x, -0.42, z]); h.face(b, [x, -0.42, z])
      for (let i = 0; i < n; i++) h.face([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], [x, -0.42, z])
      for (let i = 0; i < 6; i++) {
        const t = i * TAU / 6
        h.line([x, -0.42, z + side * 0.095], [x + 0.14 * Math.cos(t), -0.42 + 0.14 * Math.sin(t), z + side * 0.095])
      }
    }
    const y = z - side * 0.13
    for (const s of [[[0.64, -0.36], [0.5, -0.04]], [[0.5, -0.04], [0.06, 0.02]], [[0.06, 0.02], [-0.3, -0.16]], [[-0.3, -0.16], [0.02, -0.36]], [[-0.3, -0.16], [-0.62, -0.36]]]) {
      h.strut([s[0][0], s[0][1], y], [s[1][0], s[1][1], y], 3)
      h.strut([s[0][0], s[0][1] + 0.035, y], [s[1][0], s[1][1] + 0.035, y], 3)
    }
  }
  // Camera mast on the front right corner.
  h.box(0.4, 0.42, 0.2, 0.05, 0.44, 0.05)
  h.box(0.42, 0.7, 0.2, 0.14, 0.13, 0.26)
  for (const z of [0.12, 0.28]) h.line([0.495, 0.67, z], [0.495, 0.73, z])
  hoop(h, 0.495, 0.035, 8, 0.7, 0.2)
  // The arm, folded out in front, with its tool head.
  h.box(0.62, 0.02, -0.2, 0.26, 0.05, 0.05)
  h.strut([0.74, 0.02, -0.2], [1.0, 0.22, -0.2], 4)
  h.strut([0.74, 0.06, -0.2], [0.98, 0.25, -0.2], 4)
  h.strut([1.0, 0.24, -0.2], [1.08, -0.02, -0.2], 3)
  h.box(1.08, -0.1, -0.2, 0.15, 0.17, 0.15)
  // Antennas on the deck.
  h.loft([[-0.32, 0.1], [-0.29, 0.1]], { n: 6, y: 0.33, z: -0.18 })
  h.line([-0.3, 0.21, -0.18], [-0.3, 0.26, -0.18])
  h.loft([[-0.3, 0.035], [-0.22, 0.035]], { n: 8, y: 0.25, z: 0.18 })
  return h
}

// Voyager: a big dish, a ten-sided bus, a long magnetometer boom, the power
// source on its own boom, the camera arm and two whip antennas.
function voyager() {
  const h = hull()
  h.loft([[0.06, 0.05], [0.09, 0.2], [0.15, 0.34], [0.23, 0.46]], { n: 18, open: true })
  h.loft([[0.4, 0.07], [0.44, 0.07]], { n: 10 })
  for (let k = 0; k < 3; k++) {
    const t = k * TAU / 3 + 0.5
    h.strut([0.15, 0.34 * Math.sin(t), 0.34 * Math.cos(t)], [0.4, 0.06 * Math.sin(t), 0.06 * Math.cos(t)], 3)
  }
  h.loft([[-0.12, 0.2], [0.04, 0.2]], { n: 10 })
  // Magnetometer boom: a thin three-sided lattice.
  const from = [-0.04, 0.12, 0.16], to = [-0.42, 0.62, 1.12], bays = 14
  for (let i = 0; i < bays; i++) for (let k = 0; k < 3; k++) {
    const p = function(j, q) { const t = q * TAU / 3, u = j / bays; return [from[0] + (to[0] - from[0]) * u + 0.022 * Math.cos(t), from[1] + (to[1] - from[1]) * u + 0.022 * Math.sin(t), from[2] + (to[2] - from[2]) * u] }
    h.line(p(i, k), p(i + 1, k))
    h.line(p(i, k), p(i + 1, (k + 1) % 3))
  }
  // Three power units in a row.
  h.strut([-0.06, -0.1, 0.16], [-0.1, -0.24, 0.4], 3)
  for (let i = 0; i < 3; i++) h.box(-0.11 - i * 0.012, -0.29 - i * 0.075, 0.47 + i * 0.13, 0.1, 0.1, 0.11)
  // Science boom with the camera platform.
  h.strut([-0.04, 0.05, -0.19], [-0.08, 0.08, -0.74], 6)
  h.strut([-0.1, 0.0, -0.18], [-0.08, 0.08, -0.74], 6)
  h.box(-0.08, 0.12, -0.46, 0.09, 0.08, 0.1)
  h.box(-0.08, 0.08, -0.8, 0.15, 0.17, 0.12)
  h.loft([[0, 0.045], [0.14, 0.045]], { n: 8, y: 0.13, z: -0.82 })
  h.loft([[0, 0.06], [0.1, 0.06]], { n: 8, y: 0.02, z: -0.8 })
  // Whips.
  h.strut([-0.12, -0.12, 0.05], [-0.62, -0.76, 0.42], 8)
  h.strut([-0.12, -0.12, -0.05], [-0.62, -0.76, -0.42], 8)
  // The golden record on the side of the bus.
  for (const r of [0.06, 0.03]) for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10, b = (i + 1) * TAU / 10
    h.line([-0.04 + r * Math.cos(a), -0.195, r * Math.sin(a)], [-0.04 + r * Math.cos(b), -0.195, r * Math.sin(b)])
  }
  return h
}

// Cassini: dish on top of a tall stack, the Huygens probe on its side, a
// magnetometer boom, three long antennas and twin engines.
function cassini() {
  const h = hull()
  h.loft([[0.62, 0.08], [0.66, 0.24], [0.73, 0.38], [0.82, 0.48]], { n: 18, open: true })
  h.loft([[0.94, 0.06], [0.99, 0.06]], { n: 8 })
  for (let k = 0; k < 3; k++) {
    const t = k * TAU / 3
    h.strut([0.73, 0.36 * Math.sin(t), 0.36 * Math.cos(t)], [0.94, 0.05 * Math.sin(t), 0.05 * Math.cos(t)], 3)
  }
  h.loft([[-0.62, 0.17], [-0.5, 0.23], [-0.3, 0.23], [-0.1, 0.23], [0.1, 0.2], [0.3, 0.2], [0.44, 0.26], [0.6, 0.26], [0.63, 0.12]], { n: 12 })
  for (const z of [-0.09, 0.09]) h.nozzle(-0.62, 0, z, 0.085, 0.2)
  // Huygens: a shallow cone facing sideways.
  const probe = [], tip = h.point(0.02, 0.02, 0.5), inner = [0.02, 0.02, 0.3]
  for (let i = 0; i < 14; i++) { const t = i * TAU / 14; probe.push(h.point(0.02 + 0.26 * Math.cos(t), 0.02 + 0.26 * Math.sin(t), 0.35)) }
  for (let i = 0; i < 14; i++) h.face([probe[i], probe[(i + 1) % 14], tip], inner)
  h.face(probe, [0.02, 0.02, 0.45])
  h.line([0.02, 0.02, 0.23], [0.02, 0.02, 0.35])
  // Instrument pallets.
  h.box(0.34, 0.28, -0.06, 0.26, 0.14, 0.26)
  h.loft([[0.48, 0.05], [0.56, 0.05]], { n: 8, y: 0.3, z: -0.1 })
  h.box(0.3, -0.24, -0.1, 0.18, 0.12, 0.2)
  // Three power units low down.
  for (let k = 0; k < 3; k++) {
    const t = 0.9 + k * TAU / 3
    h.box(-0.5, 0.31 * Math.sin(t), 0.31 * Math.cos(t), 0.26, 0.1, 0.1)
  }
  // Magnetometer boom and the three radio antennas that heard Saturn.
  h.strut([0.5, 0.02, -0.26], [0.5, 0.02, -1.15], 10)
  h.strut([0.54, -0.02, -0.26], [0.5, 0.02, -1.15], 10)
  h.box(0.5, 0.02, -0.72, 0.06, 0.06, 0.05)
  h.strut([0.42, -0.22, 0.05], [0.42, -0.98, 0.5], 8)
  h.strut([0.42, -0.22, -0.05], [0.42, -0.98, -0.5], 8)
  h.strut([0.42, 0.22, 0.08], [-0.02, 1.0, 0.28], 8)
  return stand(h)
}

// Juno: a six-sided body with a dish and three long solar wings.
function juno() {
  const h = hull()
  h.loft([[-0.12, 0.2], [0.1, 0.2]], { n: 6 })
  h.box(0.14, 0, 0, 0.08, 0.17, 0.17)
  h.loft([[0.19, 0.05], [0.22, 0.13], [0.28, 0.19]], { n: 14, open: true })
  h.nozzle(-0.12, 0, 0, 0.07, 0.12)
  for (let k = 0; k < 3; k++) {
    const t = TAU / 4 + k * TAU / 3, s = Math.sin(t), c = Math.cos(t), w = 0.17
    const at = function(r, q) { return [0, r * s + q * c, r * c - q * s] }
    // Four panels to a wing; the outer one of the first is the magnetometer boom.
    for (let i = 0; i < 4; i++) {
      const r0 = 0.26 + i * 0.235, r1 = r0 + 0.215, a = at(r0, -w), b = at(r1, -w), d = at(r0, w)
      if (k === 0 && i === 3) {
        for (const q of [-0.05, 0.05]) h.strut(at(r0, q), at(r1 + 0.06, 0), 3)
        const m = at(r1 + 0.06, 0); h.box(m[0], m[1], m[2], 0.06, 0.06, 0.06)
        continue
      }
      wing(h, a, [0, b[1] - a[1], b[2] - a[2]], [0, d[1] - a[1], d[2] - a[2]], 3, 4)
      for (const q of [-0.1, 0.1]) h.line(at(r0 - 0.03, q), at(r0, q))
    }
    // Struts from the body to the wing.
    h.strut([0.1, 0.17 * s, 0.17 * c], at(0.5, 0), 3)
    h.strut([-0.12, 0.17 * s, 0.17 * c], at(0.5, 0), 3)
  }
  // The V of the Waves antenna.
  for (const side of [-1, 1]) h.strut([-0.12, -0.1, side * 0.08], [-0.42, -0.3, side * 0.42], 4)
  return stand(h)
}

// One of the twin Van Allen Probes: eight-sided, four wings, booms every way.
function vanallen() {
  const h = hull()
  h.loft([[-0.2, 0.27], [0.2, 0.27]], { n: 8 })
  h.loft([[0.2, 0.13], [0.24, 0.13]], { n: 12 })
  h.loft([[-0.25, 0.13], [-0.2, 0.13]], { n: 12 })
  for (let k = 0; k < 8; k++) {
    const t = k * TAU / 8 , s = Math.sin(t), c = Math.cos(t), r = 0.252
    for (const x of [-0.1, 0.1]) h.line([x, r * s - 0.07 * c, r * c + 0.07 * s], [x, r * s + 0.07 * c, r * c - 0.07 * s])
  }
  for (let k = 0; k < 4; k++) {
    const t = TAU / 8 + k * TAU / 4, s = Math.sin(t), c = Math.cos(t), w = 0.15
    const at = function(r, q) { return [0.16, r * s + q * c, r * c - q * s] }
    const a = at(0.34, -w), b = at(0.76, -w), d = at(0.34, w)
    wing(h, a, [0, b[1] - a[1], b[2] - a[2]], [0, d[1] - a[1], d[2] - a[2]], 5, 3)
    for (const q of [-0.08, 0.08]) h.line(at(0.25, q), at(0.34, q))
    // Every second wing carries a sensor boom; wire antennas run between them.
    if (k % 2 === 0) {
      h.strut(at(0.76, 0), at(1.14, 0), 5)
      const m = at(1.14, 0); h.box(m[0], m[1], m[2], 0.09, 0.09, 0.09)
    }
    const u = k * TAU / 4
    h.strut([0, 0.26 * Math.sin(u), 0.26 * Math.cos(u)], [0, 1.05 * Math.sin(u), 1.05 * Math.cos(u)], 8)
  }
  h.strut([0.24, 0, 0], [0.8, 0, 0], 5)
  h.strut([-0.25, 0, 0], [-0.8, 0, 0], 5)
  return stand(h)
}

// Kepler: a telescope tube with a slanted sunshade on a wider six-sided bus.
function kepler() {
  const h = hull()
  h.loft([[-0.86, 0.36], [-0.5, 0.36]], { n: 6 })
  h.loft([[-0.5, 0.3], [-0.42, 0.25], [-0.1, 0.25], [0.22, 0.25], [0.52, 0.25]], { n: 14 })
  // The open end is cut at a slant.
  const n = 14, low = [], rim = []
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * TAU / n, s = Math.sin(t), c = Math.cos(t)
    low.push([0.52, 0.27 * s, 0.27 * c]); rim.push([0.82 + 0.2 * s, 0.27 * s, 0.27 * c])
  }
  for (let i = 0; i < n; i++) h.plate([low[i], low[(i + 1) % n], rim[(i + 1) % n], rim[i]])
  // Solar panels wrap round the sunny side.
  for (let k = 0; k < 4; k++) {
    const a = TAU / 12 + k * TAU / 12, b = a + TAU / 12, r = 0.4
    const p = [-0.46, r * Math.sin(a), r * Math.cos(a)]
    wing(h, p, [0.86, 0, 0], [0, r * (Math.sin(b) - Math.sin(a)), r * (Math.cos(b) - Math.cos(a))], 7, 2)
  }
  // Dish, star trackers and thruster blocks on the bus.
  h.loft([[-0.87, 0.03], [-0.91, 0.12], [-0.98, 0.2]], { n: 12, y: -0.05, open: true })
  h.line([-0.86, -0.05, 0], [-1.04, -0.05, 0])
  for (const side of [-1, 1]) {
    h.box(-0.68, -0.1, side * 0.36, 0.16, 0.12, 0.08)
    h.loft([[-0.5, 0.05], [-0.38, 0.07]], { n: 8, y: -0.3, z: side * 0.1 })
  }
  for (let i = 0; i < 6; i++) {
    const t = i * TAU / 6
    h.line([-0.8, 0.316 * Math.sin(t) - 0.1 * Math.cos(t), 0.316 * Math.cos(t) + 0.1 * Math.sin(t)], [-0.8, 0.316 * Math.sin(t) + 0.1 * Math.cos(t), 0.316 * Math.cos(t) - 0.1 * Math.sin(t)])
  }
  return h
}

// SOFIA: a short-bodied four-engined jet with a telescope door behind the wing.
function sofia() {
  const h = hull()
  h.loft([[-1.08, 0.02], [-0.92, 0.06], [-0.7, 0.115], [-0.45, 0.145], [-0.2, 0.15], [0.05, 0.15], [0.3, 0.15], [0.55, 0.15], [0.78, 0.145], [0.94, 0.11], [1.04, 0.06], [1.08, 0.015]], { n: 12 })
  // Upper deck.
  h.loft([[0.2, 0.03], [0.36, 0.1], [0.6, 0.115], [0.8, 0.1], [0.95, 0.03]], { n: 10, y: 0.09 })
  for (const side of [-1, 1]) {
    slab(h, [[0.36, -0.08, side * 0.13], [-0.06, -0.04, side * 0.55], [-0.22, -0.04, side * 0.55], [-0.14, -0.08, side * 0.13]], 0.035)
    slab(h, [[-0.06, -0.04, side * 0.55], [-0.44, 0.02, side * 1.0], [-0.53, 0.02, side * 1.0], [-0.22, -0.04, side * 0.55]], 0.022)
    for (const e of [[0.22, 0.4, -0.13], [-0.06, 0.68, -0.1]]) {
      h.loft([[e[0] - 0.16, 0.035], [e[0] - 0.04, 0.055], [e[0] + 0.1, 0.06], [e[0] + 0.14, 0.05]], { n: 10, y: e[2], z: side * e[1] })
      h.line([e[0] - 0.06, e[2] + 0.05, side * e[1]], [e[0] - 0.14, -0.05, side * e[1]])
    }
    slab(h, [[-0.76, 0.05, side * 0.08], [-1.02, 0.08, side * 0.38], [-1.1, 0.08, side * 0.38], [-0.98, 0.05, side * 0.05]], 0.02)
    for (let i = 0; i < 9; i++) h.line([-0.2 + i * 0.09, 0.03, side * 0.152], [-0.17 + i * 0.09, 0.03, side * 0.152])
    for (let i = 0; i < 4; i++) h.line([0.5 + i * 0.07, 0.13, side * 0.112], [0.53 + i * 0.07, 0.13, side * 0.112])
  }
  slab(h, [[-0.68, 0.1, 0], [-0.98, 0.46, 0], [-1.12, 0.46, 0], [-0.98, 0.08, 0]], 0.02)
  h.line([-0.9, 0.1, 0.012], [-1.06, 0.45, 0.012])
  // The open telescope door on the left side.
  const door = [[-0.36, 0.075, -0.132], [-0.58, 0.07, -0.118], [-0.58, -0.035, -0.13], [-0.36, -0.04, -0.146]]
  for (let i = 0; i < 4; i++) h.line(door[i], door[(i + 1) % 4])
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10, b = (i + 1) * TAU / 10
    h.line([-0.47 + 0.042 * Math.cos(a), 0.018 + 0.042 * Math.sin(a), -0.14], [-0.47 + 0.042 * Math.cos(b), 0.018 + 0.042 * Math.sin(b), -0.14])
  }
  return h
}

// The shell from Georges Méliès' film Le Voyage dans la Lune (1902): a riveted
// iron bullet with bands, portholes and a hatch.
function moonshell() {
  const h = hull(), n = 16, r = 0.42
  h.loft([[-1.02, 0.05], [-1.015, 0.14], [-1.005, 0.24], [-0.98, 0.4], [-0.94, r], [-0.78, r], [-0.62, r], [-0.46, r], [-0.3, r], [-0.14, r], [0.02, r], [0.24, 0.405], [0.46, 0.36], [0.66, 0.285], [0.83, 0.19], [0.95, 0.09], [1.0, 0.03]], { n: n })
  // Raised bands with a row of rivets on each side.
  for (const x of [-0.9, -0.3, 0.1]) h.loft([[x - 0.035, r - 0.01], [x - 0.03, r + 0.022], [x + 0.03, r + 0.022], [x + 0.035, r - 0.01]], { n: n })
  for (const x of [-0.8, -0.4, -0.2, 0.0]) for (let i = 0; i < n; i++) for (const d of [0.25, 0.75]) {
    const a = (i + 0.5) * TAU / n, b = a + TAU / n, q = r + 0.003
    const y = q * (Math.sin(a) + (Math.sin(b) - Math.sin(a)) * d), z = q * (Math.cos(a) + (Math.cos(b) - Math.cos(a)) * d)
    h.line([x - 0.009, y, z], [x + 0.009, y, z])
  }
  // Raised portholes on both sides; hinges and a bolt on the hatch in the base.
  for (const side of [-1, 1]) for (const x of [-0.6, -0.12]) {
    const inner = [], rim = [], foot = [], mid = [x, 0, side * 0.3]
    for (let i = 0; i < 12; i++) {
      const c = Math.cos(i * TAU / 12), s = Math.sin(i * TAU / 12)
      foot.push(h.point(x + 0.1 * c, 0.1 * s, side * 0.4))
      rim.push(h.point(x + 0.1 * c, 0.1 * s, side * 0.46))
      inner.push(h.point(x + 0.065 * c, 0.065 * s, side * 0.462))
    }
    for (let i = 0; i < 12; i++) {
      const j = (i + 1) % 12
      h.face([foot[i], foot[j], rim[j], rim[i]], mid)
      h.face([rim[i], rim[j], inner[j], inner[i]], mid)
    }
    h.face(inner, mid)
  }
  h.box(-1.03, 0, 0.17, 0.04, 0.04, 0.1)
  for (const y of [-0.1, 0.1]) h.box(-1.02, y, -0.24, 0.04, 0.04, 0.1)
  // A lifting eye on top.
  h.box(-0.1, r + 0.02, 0, 0.12, 0.05, 0.08)
  return h
}

// A long lattice ship: crew in the big turning ring, a small ring turning the
// other way, a wedge-shaped bridge and a lone engine far behind.
function ring() {
  const h = hull()
  const torus = function(x, r, wide, tall, n) {
    const rings = []
    for (let i = 0; i < n; i++) {
      const t = i * TAU / n, s = Math.sin(t), c = Math.cos(t)
      rings.push([[-wide, 0], [-wide * 0.6, tall], [wide * 0.6, tall], [wide, 0], [wide * 0.6, -tall], [-wide * 0.6, -tall]]
        .map(function(p) { return h.point(x + p[0], (r + p[1]) * s, (r + p[1]) * c) }))
    }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * TAU / n, a = rings[i], b = rings[(i + 1) % n]
      for (let k = 0; k < 6; k++) h.face([a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]], [x, r * Math.sin(t), r * Math.cos(t)])
    }
  }
  torus(0.18, 0.72, 0.12, 0.06, 24)
  torus(-0.3, 0.3, 0.06, 0.035, 16)
  // Window strips on the inside and front of the ring.
  for (let i = 0; i < 24; i++) {
    const a = (i + 0.25) * TAU / 24, b = (i + 0.75) * TAU / 24
    h.line([0.262, 0.755 * Math.sin(a), 0.755 * Math.cos(a)], [0.262, 0.755 * Math.sin(b), 0.755 * Math.cos(b)])
  }
  for (let k = 0; k < 3; k++) {
    const t = TAU / 4 + k * TAU / 3, s = Math.sin(t), c = Math.cos(t)
    // Spokes with a lift shaft, stays to the hub.
    for (const d of [-0.035, 0.035]) h.strut([0.18 + d, 0.1 * s, 0.1 * c], [0.18 + d, 0.66 * s, 0.66 * c], 8)
    h.box(0.18, 0.4 * s, 0.4 * c, 0.1, 0.09, 0.09)
    h.strut([0.42, 0.06 * s, 0.06 * c], [0.24, 0.66 * s, 0.66 * c], 6)
    h.strut([-0.3, 0.05 * s, 0.05 * c], [-0.3, 0.27 * s, 0.27 * c], 3)
    // Radiators by the engine.
    const u = t + TAU / 6, us = Math.sin(u), uc = Math.cos(u)
    for (let i = 0; i < 3; i++) h.plate([[-0.96 + i * 0.12, 0.09 * us, 0.09 * uc], [-0.85 + i * 0.12, 0.09 * us, 0.09 * uc], [-0.85 + i * 0.12, 0.34 * us, 0.34 * uc], [-0.96 + i * 0.12, 0.34 * us, 0.34 * uc]])
  }
  h.loft([[0.04, 0.07], [0.08, 0.11], [0.28, 0.11], [0.32, 0.07]], { n: 10 })
  h.truss(-0.6, 0.04, 0.045, 8)
  h.truss(0.32, 0.72, 0.045, 5)
  // Bridge and side tanks.
  h.loft([[0.72, 0.08], [0.8, 0.17], [0.98, 0.16], [1.2, 0.05]], { n: 6, squash: 0.7, turn: 0 })
  for (const z of [-0.06, 0, 0.06]) h.line([1.0, 0.105, z - 0.02], [1.0, 0.105, z + 0.02])
  h.dish(0.86, 0.2, 0, 0.07, 1)
  h.line([0.86, 0.12, 0], [0.86, 0.2, 0])
  for (const side of [-1, 1]) h.loft([[-0.62, 0.03], [-0.56, 0.075], [-0.46, 0.075], [-0.4, 0.03]], { n: 8, z: side * 0.12 })
  h.loft([[-1.02, 0.07], [-0.96, 0.1], [-0.68, 0.1], [-0.6, 0.06]], { n: 10 })
  h.nozzle(-1.02, 0, 0, 0.13, 0.22)
  return h
}

// A stubby work boat: off-centre cabin, crane with a claw, two fat engines, a
// tow winch and a deck of salvaged odds and ends.
function tug() {
  const h = hull()
  slab(h, [[0.72, -0.08, -0.26], [0.92, -0.08, -0.12], [0.92, -0.08, 0.12], [0.72, -0.08, 0.26], [0.46, -0.08, 0.272], [0.2, -0.08, 0.284], [-0.06, -0.08, 0.296], [-0.33, -0.08, 0.308], [-0.6, -0.08, 0.32], [-0.72, -0.08, 0.2], [-0.72, -0.08, -0.2], [-0.6, -0.08, -0.32], [-0.33, -0.08, -0.308], [-0.06, -0.08, -0.296], [0.2, -0.08, -0.284], [0.46, -0.08, -0.272]], 0.26)
  // A rubbing strake and scuffed plates along both sides.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const x = 0.68 - i * 0.2, z = side * (0.266 + i * 0.0092); h.line([x, -0.06, z], [x - 0.17, -0.06, z + side * 0.008]) }
    for (const x of [0.33, 0.07]) for (const y of [-0.12, -0.17]) h.line([x, y, side * 0.29], [x - 0.09, y, side * 0.294])
  }
  h.box(0.05, -0.25, 0, 0.9, 0.09, 0.34)
  // Bumper bars at the bow.
  for (const y of [-0.14, -0.04]) { h.strut([0.98, y, -0.13], [0.98, y, 0.13], 3); for (const z of [-0.1, 0.1]) h.line([0.92, y, z], [0.98, y, z]) }
  // Cabin on the right with a slanted front, a roof box and lamps.
  const cab = [[0.68, 0.05], [0.56, 0.36], [0.2, 0.36], [0.14, 0.05]], a = [], b = [], mid = [0.4, 0.2, 0.12]
  for (const p of cab) { a.push(h.point(p[0], p[1], 0.0)); b.push(h.point(p[0], p[1], 0.24)) }
  h.face(a, mid); h.face(b, mid)
  for (let i = 0; i < 4; i++) h.face([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], mid)
  for (const z of [[0.02, 0.11], [0.13, 0.22]]) {
    const c = [[0.647, 0.15, z[0]], [0.585, 0.31, z[0]], [0.585, 0.31, z[1]], [0.647, 0.15, z[1]]]
    for (let i = 0; i < 4; i++) h.line(c[i], c[(i + 1) % 4])
  }
  const w = [[0.5, 0.18], [0.46, 0.3], [0.28, 0.3], [0.28, 0.18]]
  for (let i = 0; i < 4; i++) h.line([w[i][0], w[i][1], 0.246], [w[(i + 1) % 4][0], w[(i + 1) % 4][1], 0.246])
  h.box(0.34, 0.39, 0.12, 0.14, 0.05, 0.12)
  h.strut([0.24, 0.36, 0.2], [0.18, 0.66, 0.2], 3)
  for (const z of [0.04, 0.2]) h.box(0.54, 0.385, z, 0.05, 0.05, 0.05)
  // Engines on stub arms, with bands and bells.
  for (const side of [-1, 1]) {
    const z = side * 0.52
    h.loft([[-0.86, 0.13], [-0.8, 0.18], [-0.62, 0.18], [-0.44, 0.18], [-0.26, 0.16], [-0.18, 0.09]], { n: 10, y: 0.0, z: z })
    h.loft([[-0.58, 0.17], [-0.57, 0.2], [-0.51, 0.2], [-0.5, 0.17]], { n: 10, y: 0.0, z: z })
    h.nozzle(-0.86, 0, z, 0.16, 0.2)
    h.box(-0.5, -0.06, side * 0.34, 0.22, 0.09, 0.12)
  }
  // Crane: turntable, two-part jib, cable and a three-fingered claw.
  h.loft([[0, 0.1], [0.05, 0.1]].map(function(s) { return [s[0] - 0.1, s[1]] }), { n: 10, y: 0.1, z: -0.17, squash: 0.5 })
  h.box(-0.08, 0.13, -0.17, 0.14, 0.14, 0.14)
  const jib = [[-0.08, 0.2, -0.17], [0.26, 0.62, -0.19], [0.84, 0.5, -0.22]]
  for (let i = 0; i < 2; i++) for (const d of [-0.025, 0.025]) h.strut([jib[i][0], jib[i][1] + d, jib[i][2]], [jib[i + 1][0], jib[i + 1][1] + d, jib[i + 1][2]], 6)
  for (let i = 0; i < 6; i++) h.line([0.26 + i * 0.097, 0.645 - i * 0.02 - (i % 2) * 0.05, -0.19 - i * 0.005], [0.357 + i * 0.097, 0.575 - i * 0.02 + (i % 2) * 0.05, -0.195 - i * 0.005])
  h.strut([0.84, 0.48, -0.22], [0.84, 0.26, -0.22], 3)
  h.box(0.84, 0.24, -0.22, 0.06, 0.05, 0.06)
  for (let k = 0; k < 3; k++) {
    const t = k * TAU / 3, x = Math.cos(t), z = Math.sin(t)
    h.line([0.84 + 0.03 * x, 0.22, -0.22 + 0.03 * z], [0.84 + 0.1 * x, 0.15, -0.22 + 0.1 * z])
    h.line([0.84 + 0.1 * x, 0.15, -0.22 + 0.1 * z], [0.84 + 0.04 * x, 0.06, -0.22 + 0.04 * z])
  }
  // Salvage on the aft deck and a tow hook at the stern.
  h.box(-0.38, 0.13, 0.12, 0.24, 0.15, 0.2)
  h.box(-0.42, 0.25, 0.08, 0.13, 0.09, 0.12)
  h.loft([[-0.62, 0.075], [-0.32, 0.075]], { n: 8, y: 0.12, z: -0.13 })
  h.box(-0.76, -0.08, 0, 0.08, 0.1, 0.12)
  h.strut([-0.8, -0.08, 0], [-1.0, -0.08, 0], 2)
  hoop(h, -1.0, 0.05, 8, -0.08, 0)
  return h
}

// The International Space Station: a long truss with eight solar wings and the
// modules hung crosswise below it.
function iss() {
  const h = hull()
  // Truss, along z. Built as a lattice of its own since truss() runs along x.
  const c = [[0.035, 0.035], [0.035, -0.035], [-0.035, -0.035], [-0.035, 0.035]], bays = 22, z0 = -1.1, step = 0.1
  for (let i = 0; i <= bays; i++) for (let k = 0; k < 4; k++) {
    const a = c[k], b = c[(k + 1) % 4], z = z0 + i * step
    h.line([a[0], a[1], z], [b[0], b[1], z])
    if (i === bays) continue
    h.line([a[0], a[1], z], [a[0], a[1], z + step])
    h.line([a[0], a[1], z], [b[0], b[1], z + step])
  }
  // Four pairs of solar wings: two blankets each side of a mast.
  for (const z of [-1.06, -0.72, 0.72, 1.06]) for (const way of [-1, 1]) {
    h.strut([way * 0.035, 0, z], [way * 0.86, 0, z], 6)
    for (const side of [-1, 1]) wing(h, [way * 0.12, 0, z + side * 0.015], [way * 0.72, 0, 0], [0, 0, side * 0.115], 7, 2)
  }
  // White radiators trailing from the middle.
  for (const z of [-0.36, 0.36]) for (const d of [-0.08, 0, 0.08])
    wing(h, [-0.06, -0.02, z + d - 0.035], [-0.42, -0.1, 0], [0, 0, 0.07], 4, 1)
  // Modules in a row along the flight direction.
  const y = -0.15
  const can = function(x0, x1, r) { h.loft([[x0, r * 0.55], [x0 + 0.03, r], [(x0 + x1) / 2, r], [x1 - 0.03, r], [x1, r * 0.55]], { n: 10, y: y }) }
  can(-0.98, -0.68, 0.075)
  can(-0.67, -0.38, 0.08)
  can(-0.37, -0.17, 0.085)
  can(-0.16, 0.16, 0.085)
  can(0.17, 0.4, 0.085)
  h.loft([[0.4, 0.05], [0.47, 0.05], [0.5, 0.06]], { n: 10, y: y })
  // Laboratories to both sides of the front node, as bodies along z.
  const across = function(x, za, zb, r) {
    const n = 10, rows = [[za, r * 0.6], [za + (zb - za) * 0.12, r], [(za + zb) / 2, r], [zb - (zb - za) * 0.12, r], [zb, r * 0.6]].map(function(s) {
      const ids = []
      for (let i = 0; i < n; i++) ids.push(h.point(x + s[1] * Math.cos(i * TAU / n), y + s[1] * Math.sin(i * TAU / n), s[0]))
      return ids
    })
    const mid = [x, y, (za + zb) / 2]
    for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) h.face([rows[k][i], rows[k][(i + 1) % n], rows[k + 1][(i + 1) % n], rows[k + 1][i]], mid)
    h.face(rows[0], mid); h.face(rows[4], mid)
  }
  across(0.29, 0.09, 0.34, 0.085)
  across(0.29, -0.09, -0.5, 0.085)
  h.box(0.29, y - 0.02, -0.6, 0.2, 0.03, 0.18)
  h.box(0.24, y + 0.12, -0.3, 0.12, 0.08, 0.12)
  across(-0.27, 0.09, 0.27, 0.07)
  across(-0.27, -0.09, -0.27, 0.07)
  // Visiting craft with small wings at the back, a capsule at the front.
  h.loft([[-1.24, 0.045], [-1.2, 0.055], [-1.1, 0.055], [-1.04, 0.05], [-0.99, 0.03]], { n: 8, y: y })
  for (const side of [-1, 1]) {
    wing(h, [-1.19, y, side * 0.06], [0.07, 0, 0], [0, 0, side * 0.2], 1, 4)
    wing(h, [-0.92, y, side * 0.08], [0.1, 0, 0], [0, 0, side * 0.26], 1, 4)
  }
  h.loft([[0.51, 0.075], [0.58, 0.075], [0.68, 0.035]], { n: 10, y: y })
  // Cupola below, the long arm above.
  h.box(-0.27, y - 0.12, 0, 0.09, 0.07, 0.09)
  h.box(0, -0.055, 0, 0.12, 0.05, 0.12)
  h.strut([0.05, 0.04, 0.2], [0.2, 0.26, 0.12], 4)
  h.strut([0.2, 0.26, 0.12], [0.5, 0.12, -0.05], 5)
  return h
}

// Where each point lands on a flat picture, one unit per hull unit, as
// [right, up, depth], with the ship turned by angle and seen from slightly above.
function project(points, angle) {
  const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(0.38), st = Math.sin(0.38)
  return points.map(function(p) {
    const x = p[0] * ca + p[2] * sa, z = -p[0] * sa + p[2] * ca
    const y = p[1] * ct - z * st, depth = p[1] * st + z * ct
    const f = 4 / (4 - depth)
    return [x * f, y * f, depth]
  })
}

// What is visible, far to near: { ids, depth, line }. Outer faces that look
// away are left out. Lines win a tie, since they lie on the face they mark.
function visible(h, seen) {
  const out = []
  for (const f of h.faces) {
    let area = 0, depth = 0
    for (let i = 0; i < f.ids.length; i++) {
      const p = seen[f.ids[i]], q = seen[f.ids[(i + 1) % f.ids.length]]
      area += p[0] * q[1] - q[0] * p[1]
      depth += p[2]
    }
    if (f.open || area > 0) out.push({ ids: f.ids, depth: depth / f.ids.length, line: false })
  }
  for (const l of h.lines) out.push({ ids: l, depth: (seen[l[0]][2] + seen[l[1]][2]) / 2 + 0.02, line: true })
  return out.sort(function(a, b) { return a.depth - b.depth })
}

// The most room the hull takes to each side at any point of a full turn.
function extent(points) {
  let across = 0, up = 0
  for (let i = 0; i < 72; i++)
    for (const p of project(points, i * Math.PI / 36)) {
      across = Math.max(across, Math.abs(p[0]))
      up = Math.max(up, Math.abs(p[1]))
    }
  return [across, up]
}

const makers = { freighter: freighter, cruiser: cruiser, runner: runner, surveyor: surveyor, hive: hive,
  moonshell: moonshell, ring: ring, tug: tug,
  iss: iss, shuttle: shuttle, sls: sls, perseverance: perseverance, voyager: voyager, cassini: cassini, juno: juno,
  vanallen: vanallen, kepler: kepler, sofia: sofia }
const cache = {}
function get(name) {
  if (cache[name]) return cache[name]
  const h = (makers[name] || probe)()
  h.extent = extent(h.points)
  cache[name] = h
  return h
}
