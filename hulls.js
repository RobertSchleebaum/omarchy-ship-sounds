.pragma library

// Original hull designs for hidden-line drawing. x points forward, y up, about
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

const cache = {}
function get(name) {
  if (cache[name]) return cache[name]
  const h = name === "freighter" ? freighter() : name === "cruiser" ? cruiser() : name === "runner" ? runner()
    : name === "surveyor" ? surveyor() : name === "hive" ? hive() : probe()
  h.extent = extent(h.points)
  cache[name] = h
  return h
}
