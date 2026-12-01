# The Godot version of tree.js, which explains each step: it grows a tree's branches from a seed, then builds them out
# of voxel blocks or in a low-poly style. Change both together, keeping the sums in the same order, or their trees won't match. Points are
# [x, y, z] lists because Vector3 is less exact than the numbers tree.js uses.

# The same lists as in tree.js, in the same order.
const RANGES := ["height", "thickness", "lean", "twist", "rough", "branches", "bare", "width", "roots", "fullness", "block", "leafSize", "leafThick", "age"]
const STEPS := {"branches": 1.0, "block": 12.5}
const CLUMP_SHAPES := {
	"round": [0.0, 1.0, 1.0, 0.5],
	"pointed": [0.6, 1.7, 1.0, 0.5],
	"long": [0.0, 1.0, 2.0, 0.5],
	"heart": [0.3, 0.9, 1.7, 0.4],
	"maple": [0.2, 1.0, 1.0, 1.0],
	"needles": [0.4, 1.3, 1.3, 0.9],
}
const LEAF_SHAPES := {
	"round": [[0.38, 0.22], [0.38, 0.76]],
	"pointed": [[0.3, 0.4]],
	"long": [[0.14, 0.42]],
	"heart": [[0.28, -0.14], [0.5, 0.2]],
	"maple": [[0.46, 0.08], [0.26, 0.32], [0.6, 0.6], [0.2, 0.64]],
	"needles": [[0.1, 0.4]],
}
const LEAFY := {
	"pine": {"out": 0.8, "along": 0.9, "down": -0.15, "flat": 0.5, "droop": 0.05, "every": 0.35},
	"spruce": {"out": 0.9, "along": 0.7, "down": 0.35, "flat": 0.4, "droop": 0.35, "every": 0.45},
	"fir": {"out": 1.0, "along": 0.6, "down": 0.1, "flat": 0.35, "droop": 0.15, "every": 0.45},
	"willow": {"out": 0.45, "along": 1.0, "down": 0.2, "flat": 1.0, "droop": 0.0, "every": 0.28, "round": true},
	"palm": {"out": 1.0, "along": 0.7, "down": 0.55, "flat": 0.3, "droop": 0.6, "every": 0.22},
}
const CONIFERS := {
	"pine": {"rise": 0.3, "gap": 0.95, "wide": 0.42},
	"spruce": {"rise": -0.4, "gap": 0.7, "wide": 0.36},
	"fir": {"rise": -0.05, "gap": 0.65, "wide": 0.38},
}


# Makes the tree's surface arrays (no mesh yet) from a seed and a look. `changes` replaces any settings the seed picked,
# such as {"age": 30}. This part is safe to run on another thread.
static func tree_arrays(tree_seed: int, look: Dictionary, changes := {}) -> Array:
	var o := _pick_tree(tree_seed, look)
	o.merge(changes, true)
	var tree := _cut_tree(tree_seed, _age_tree(tree_seed, _grow_tree(tree_seed, o), o), o)
	return _poly_arrays(tree_seed, tree, o, []) if o.style == "low-poly" else _voxel_arrays(tree_seed, tree, o, [], false)


# Makes the same tree as separate parts (see makeParts in tree.js): {"trunk", "branches", "leaves", "collision"}. The
# first three are surface arrays, and can be empty. Each item in "collision" is the corners of one convex shape. This is
# also safe to run on another thread.
static func tree_parts(tree_seed: int, look: Dictionary, changes := {}) -> Dictionary:
	var o := _pick_tree(tree_seed, look)
	o.merge(changes, true)
	var tree := _cut_tree(tree_seed, _age_tree(tree_seed, _grow_tree(tree_seed, o), o), o)
	var parts := [] # each triangle's part: 0 trunk, 1 branches or 2 leaves
	var whole := _poly_arrays(tree_seed, tree, o, parts) if o.style == "low-poly" else _voxel_arrays(tree_seed, tree, o, parts, true)
	var out := {"collision": _solid_shapes(tree)}
	var names := ["trunk", "branches", "leaves"]
	for part in 3:
		var verts := PackedVector3Array()
		var normals := PackedVector3Array()
		var colors := PackedColorArray()
		var index := PackedInt32Array()
		var moved := {}
		for i in whole[Mesh.ARRAY_INDEX].size():
			if parts[floori(i / 3.0)] != part:
				continue
			var corner: int = whole[Mesh.ARRAY_INDEX][i]
			if not moved.has(corner):
				moved[corner] = verts.size()
				verts.append(whole[Mesh.ARRAY_VERTEX][corner])
				normals.append(whole[Mesh.ARRAY_NORMAL][corner])
				colors.append(whole[Mesh.ARRAY_COLOR][corner])
			index.append(moved[corner])
		out[names[part]] = _arrays(verts, normals, colors, index)
	return out


# Turns tree_parts' result into nodes: "trunk", "branches" and "leaves" meshes, plus a "trunk_body" that makes only the
# trunk and roots solid. Parts with nothing in them are left out.
static func parts_to_node(parts: Dictionary) -> Node3D:
	var root := Node3D.new()
	root.name = "tree"
	for part in ["trunk", "branches", "leaves"]:
		if parts[part][Mesh.ARRAY_VERTEX].is_empty():
			continue
		var node := MeshInstance3D.new()
		node.name = part
		node.mesh = arrays_to_mesh(parts[part])
		root.add_child(node)
	var body := StaticBody3D.new()
	body.name = "trunk_body"
	root.add_child(body)
	for points in parts.collision:
		var shape := CollisionShape3D.new()
		shape.shape = ConvexPolygonShape3D.new()
		shape.shape.points = points
		body.add_child(shape)
	return root


static func _solid_shapes(tree: Dictionary) -> Array[PackedVector3Array]:
	var shapes: Array[PackedVector3Array] = []
	for branch in tree.branches:
		if branch.level:
			continue
		var pts: Array = branch.pts
		var last := pts.size() - 1 if branch.id == 1 else 8
		var parts := mini(last, 6 if branch.id == 1 else 2)
		for i in parts:
			var from: Dictionary = pts[roundi(float(i) * last / parts)]
			var to: Dictionary = pts[roundi(float(i + 1) * last / parts)]
			var dir := _unit(_add(to.p, from.p, -1.0))
			var u := _unit(_cross(dir, [1.0, 0.0, 0.0] if absf(dir[0]) < 0.9 else [0.0, 0.0, 1.0]))
			var w := _cross(dir, u)
			var points := PackedVector3Array()
			for end in [from, to]:
				for j in 8:
					var p := _add(_add(end.p, u, cos(TAU * j / 8.0) * end.r), w, sin(TAU * j / 8.0) * end.r)
					points.append(Vector3(p[0], p[1], p[2]))
			shapes.append(points)
	return shapes


# These two add each triangle's part to `parts`. With `full_wood`, the trunk also has faces under
# branches and leaves, and branches have them under leaves.
static func _voxel_arrays(tree_seed: int, tree: Dictionary, o: Dictionary, parts: Array, full_wood: bool) -> Array:
	var size: float = o.block / 100.0
	var rough: float = o.rough / 100.0
	var full: float = o.fullness / 100.0
	var twist: float = o.twist / 100.0

	var shape: Array = CLUMP_SHAPES[o.leafShape]
	var angular: float = shape[0]
	var up: float = shape[1]
	var down: float = shape[2]
	var ragged: float = shape[3]
	var thick: float = 1.0 + (o.leafThick - 30.0) / 100.0
	var clumps := []
	for clump in tree.clumps:
		clumps.append({"p": clump.p, "r": clump.r * (1.0 + (o.leafSize - 50.0) / 120.0)})
	var edge := 1.0 + ragged / 2.0
	var stretch := maxf(1.0, maxf(1.2 * up * thick, 1.2 * down * thick))

	var leafy := _leafy_of(tree, o)
	var style: Dictionary = LEAFY.get(o.get("type", ""), {"flat": 0.0, "droop": 0.0})
	var flat: float = style.flat
	var droop: float = style.droop
	var leafy_reach := func(w: float) -> float:
		return 1.2 * (maxf(maxf(w, size * 0.7), maxf(w * flat * thick, size * 0.7)) + droop * maxf(w, size * 0.7))

	var lo := [0.0, 0.0, 0.0]
	var hi := [0.0, 0.0, 0.0]
	var cover := func(p: Array, r: float) -> void:
		for i in 3:
			lo[i] = minf(lo[i], p[i] - r)
			hi[i] = maxf(hi[i], p[i] + r)
	for b in tree.branches:
		for q in b.pts:
			cover.call(q.p, q.r + size * 2.0)
	for clump in clumps:
		cover.call(clump.p, clump.r * edge * stretch + size)
	for b in leafy:
		for q in b.pts:
			cover.call(q.p, leafy_reach.call(q.w) + size)
	var x0 := floori(lo[0] / size) - 1
	var y0 := -1
	var z0 := floori(lo[2] / size) - 1
	var nx := floori(hi[0] / size) + 2 - x0
	var ny := floori(hi[1] / size) + 2 - y0
	var nz := floori(hi[2] / size) + 2 - z0
	var row := nx
	var layer := nx * ny
	var cells := layer * nz
	const WOOD := 1
	const LEAF := 2
	const TWIG := 3
	var kind := PackedByteArray()
	kind.resize(cells)
	var tone := PackedFloat32Array()
	tone.resize(cells)
	var depth := PackedFloat32Array()
	depth.resize(cells)
	depth.fill(9.0)

	var ring_at := PackedByteArray()
	ring_at.resize(cells)
	var is_trunk := PackedByteArray()
	is_trunk.resize(cells)
	for branch in tree.branches:
		var pts: Array = branch.pts
		var id: int = branch.id
		var cuts := _cuts_of(branch)
		var spare := size / 2.0 if _len(_add(pts[-1].p, pts[0].p, -1.0)) < size * 2.0 else 0.0
		var columns := maxi(5, roundi(TAU * pts[pts.size() >> 1].r / size))
		var along := 0.0
		for i in range(1, pts.size()):
			var a: Array = pts[i - 1].p
			var b: Array = pts[i].p
			var ar: float = pts[i - 1].r
			var br: float = pts[i].r
			var line := _add(b, a, -1.0)
			var length := _len(line)
			var dir := _unit(line)
			var u := _unit(_cross(dir, [0.0, 1.0, 0.0] if branch.level else [1.0, 0.0, 0.0]))
			var w := _cross(dir, u)
			var type := TWIG if ar < size * 0.6 else WOOD

			var cell := [floori(a[0] / size), floori(a[1] / size), floori(a[2] / size)]
			var n := ceili(length / size * 4.0)
			for k in n + 1:
				var next := _add(a, line, float(k) / n)
				for axis in 3:
					cell[axis] = floori(next[axis] / size)
					if cell[1] >= 0:
						var c: int = cell[0] - x0 + (cell[1] - y0) * row + (cell[2] - z0) * layer
						if not kind[c] and not (cuts and _is_past([(cell[0] + 0.5) * size, (cell[1] + 0.5) * size, (cell[2] + 0.5) * size], cuts, spare)):
							kind[c] = type
							tone[c] = 0.5
							depth[c] = 1.0
							if not branch.level:
								is_trunk[c] = 1

			var ax: float = a[0]
			var ay: float = a[1]
			var az: float = a[2]
			var lx: float = line[0]
			var ly: float = line[1]
			var lz: float = line[2]
			var pad := maxf(ar, br) + size
			for z in range(floori((minf(az, b[2]) - pad) / size), floori((maxf(az, b[2]) + pad) / size) + 1):
				for y in range(maxi(0, floori((minf(ay, b[1]) - pad) / size)), floori((maxf(ay, b[1]) + pad) / size) + 1):
					for x in range(floori((minf(ax, b[0]) - pad) / size), floori((maxf(ax, b[0]) + pad) / size) + 1):
						var vx := (x + 0.5) * size - ax
						var vy := (y + 0.5) * size - ay
						var vz := (z + 0.5) * size - az
						var t := clampf((vx * lx + vy * ly + vz * lz) / (length * length), 0.0, 1.0)
						vx -= lx * t
						vy -= ly * t
						vz -= lz * t
						var d := sqrt(vx * vx + vy * vy + vz * vz)
						var r := lerpf(ar, br, t)
						if d > r + 0.4 * rough * size:
							continue
						var middle := [(x + 0.5) * size, (y + 0.5) * size, (z + 0.5) * size] if cuts else []
						if cuts and _is_past(middle, cuts, spare):
							continue
						var s := along + length * t
						var turn: float = atan2(vx * w[0] + vy * w[1] + vz * w[2], vx * u[0] + vy * u[1] + vz * u[2]) / TAU + 1.0 + s * twist * 0.12
						var column := floori(turn * columns) % columns
						var bark := _hash(tree_seed, id, column, floori(s / 1.3 + _hash(tree_seed, id, column, -1) * 4.0))
						var c := x - x0 + (y - y0) * row + (z - z0) * layer
						if d < r + (bark - 0.5) * rough * size * 0.8 and d / r < depth[c]:
							if kind[c] != WOOD:
								kind[c] = type
							tone[c] = bark
							depth[c] = d / r
							if not branch.level:
								is_trunk[c] = 1
						if cuts and kind[c] and d < r - size * 0.5 and _is_past(middle, cuts, -size):
							ring_at[c] = 1 + floori(d / size) % 2
			along += length

	# The leaves' lumps come from random numbers on a wide grid. tree.js looks them up each time; working them out once
	# here gives the same lumps and is much faster in Godot.
	var gx0 := floori((x0 + 0.5) * size * 1.6)
	var gy0 := floori((y0 + 0.5) * size * 1.6)
	var gz0 := floori((z0 + 0.5) * size * 1.6)
	var gx := floori((x0 + nx + 0.5) * size * 1.6) + 2 - gx0
	var gy := floori((y0 + ny + 0.5) * size * 1.6) + 2 - gy0
	var gz := floori((z0 + nz + 0.5) * size * 1.6) + 2 - gz0
	var lumps := PackedFloat64Array()
	for z in gz:
		for y in gy:
			for x in gx:
				lumps.append(_hash(gx0 + x, gy0 + y, gz0 + z, tree_seed))

	var biggest := 0.0
	for clump in clumps:
		biggest = maxf(biggest, clump.r)
	var near := PackedFloat32Array()
	near.resize(cells)
	near.fill(9.0)
	var second := near.duplicate()
	var owner := PackedInt32Array()
	owner.resize(cells)
	for i in clumps.size():
		var cx: float = clumps[i].p[0]
		var cy: float = clumps[i].p[1]
		var cz: float = clumps[i].p[2]
		var cr: float = clumps[i].r
		var big := cr / biggest
		var above := lerpf(1.2, 0.8, big) * up * thick
		var below := lerpf(1.2, 0.5, big) * down * thick
		var pad := cr * edge * stretch
		for z in range(floori((cz - pad) / size), floori((cz + pad) / size) + 1):
			var pz := (z + 0.5) * size
			var vz := pz - cz
			var qz := pz * 1.6
			var fz := qz - floorf(qz)
			fz = fz * fz * (3.0 - 2.0 * fz)
			for y in range(maxi(0, floori((cy - pad) / size)), floori((cy + pad) / size) + 1):
				var py := (y + 0.5) * size
				var vy := py - cy
				vy /= above if vy > 0.0 else below
				var qy := py * 1.6
				var fy := qy - floorf(qy)
				fy = fy * fy * (3.0 - 2.0 * fy)
				var g_row := (floori(qy) - gy0) * gx + (floori(qz) - gz0) * gx * gy - gx0
				for x in range(floori((cx - pad) / size), floori((cx + pad) / size) + 1):
					var px := (x + 0.5) * size
					var vx := px - cx
					var plain := lerpf(sqrt(vx * vx + vy * vy + vz * vz), (absf(vx) + absf(vy) + absf(vz)) * 0.85, angular) / cr
					if plain > edge:
						continue
					var qx := px * 1.6
					var fx := qx - floorf(qx)
					fx = fx * fx * (3.0 - 2.0 * fx)
					var g := floori(qx) + g_row
					var h := g + gx * gy
					var d := plain + (lerpf(
						lerpf(lerpf(lumps[g], lumps[g + 1], fx), lerpf(lumps[g + gx], lumps[g + gx + 1], fx), fy),
						lerpf(lerpf(lumps[h], lumps[h + 1], fx), lerpf(lumps[h + gx], lumps[h + gx + 1], fx), fy), fz) - 0.5) * ragged
					var c := x - x0 + (y - y0) * row + (z - z0) * layer
					if d < near[c]:
						second[c] = near[c]
						near[c] = d
						owner[c] = i
					elif d < second[c]:
						second[c] = d
	for c in cells:
		if near[c] >= 1.0 or kind[c] == WOOD:
			continue
		var r: float = clumps[owner[c]].r
		var groove := 0.0 if r < size * 3.0 else minf(0.2, size / r * lerpf(1.2, 0.5, full))
		if near[c] < 0.6 or second[c] - near[c] > groove:
			kind[c] = LEAF

	for branch in leafy:
		var pts: Array = branch.pts
		for i in range(1, pts.size()):
			var a: Array = pts[i - 1].p
			var b: Array = pts[i].p
			var aw: float = pts[i - 1].w
			var bw: float = pts[i].w
			if not aw and not bw:
				continue
			var line := _add(b, a, -1.0)
			var length := _len(line)
			var pad: float = leafy_reach.call(maxf(aw, bw))
			for z in range(floori((minf(a[2], b[2]) - pad) / size), floori((maxf(a[2], b[2]) + pad) / size) + 1):
				for y in range(maxi(0, floori((minf(a[1], b[1]) - pad) / size)), floori((maxf(a[1], b[1]) + pad) / size) + 1):
					for x in range(floori((minf(a[0], b[0]) - pad) / size), floori((maxf(a[0], b[0]) + pad) / size) + 1):
						var c := x - x0 + (y - y0) * row + (z - z0) * layer
						if kind[c] == WOOD:
							continue
						var vx: float = (x + 0.5) * size - a[0]
						var vy: float = (y + 0.5) * size - a[1]
						var vz: float = (z + 0.5) * size - a[2]
						var t := clampf((vx * line[0] + vy * line[1] + vz * line[2]) / (length * length), 0.0, 1.0)
						vx -= line[0] * t
						vy -= line[1] * t
						vz -= line[2] * t
						var w := lerpf(aw, bw, t)
						var across := sqrt(vx * vx + vz * vz)
						var wide := maxf(w, size * 0.7)
						var dx := across / wide
						var dy := (vy + across * droop) / maxf(w * flat * thick, size * 0.7)
						var plain := sqrt(dx * dx + dy * dy)
						if plain < 1.2 and plain + (_hash(x, y, z, tree_seed + 1) - 0.5) * 0.4 < 1.0: # 1.2 is the furthest the random part can reach
							kind[c] = LEAF
							owner[c] = branch.id
		var p: Array = pts[-1].p
		var tip: int = floori(p[0] / size) - x0 + (floori(p[1] / size) - y0) * row + (floori(p[2] / size) - z0) * layer
		if kind[tip] != WOOD:
			kind[tip] = LEAF
			owner[tip] = branch.id

	if o.age < 70.0:
		for i in clumps.size():
			var p: Array = clumps[i].p
			var c: int = floori(p[0] / size) - x0 + (floori(p[1] / size) - y0) * row + (floori(p[2] / size) - z0) * layer
			if kind[c] != WOOD:
				kind[c] = LEAF
				owner[c] = i

	var trunk: Array = tree.branches[0].pts
	var first_point: Array = trunk[trunk.size() >> 1].p
	var todo := PackedInt32Array([floori(first_point[0] / size) - x0 + (floori(first_point[1] / size) - y0) * row + (floori(first_point[2] / size) - z0) * layer])
	var joined := PackedByteArray()
	joined.resize(cells)
	joined[todo[0]] = 1
	var moves := PackedInt32Array([1, -1, row, -row, layer, -layer])
	while not todo.is_empty():
		var c := todo[-1]
		todo.resize(todo.size() - 1)
		for m in moves:
			if kind[c + m] and not joined[c + m]:
				joined[c + m] = 1
				todo.append(c + m)
	for c in cells:
		if not joined[c]:
			kind[c] = 0

	var reach := maxi(2, roundi(1.25 / size))
	var rays: Array[Vector3i] = []
	var weights := PackedFloat64Array()
	var total := 0.0
	for x in range(-1, 2):
		for y in range(-1, 2):
			for z in range(-1, 2):
				if x or y or z:
					rays.append(Vector3i(x, y, z))
					weights.append(1.0 + 0.9 * y / sqrt(float(x * x + y * y + z * z)))
					total += weights[-1]

	var barks := _barks(o)
	var leaves := _ramp(o.leaf, 9, 0.4, 1.55, 0.06)
	var rings := _rings(o)
	var sides := [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0), Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
	var quads := []
	for side: Vector3i in sides:
		var u := Vector3i(side.y, side.z, side.x).abs()
		var w := Vector3i(Vector3(side).cross(Vector3(u)).abs())
		var corner := side.max(Vector3i.ZERO)
		var quad := [corner, corner + u, corner + u + w, corner + w]
		if Vector3(u).cross(Vector3(w)).dot(Vector3(side)) < 0.0:
			quad.reverse()
		quads.append(quad)
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var index := PackedInt32Array()
	for z in range(z0 + 1, z0 + nz - 1):
		for y in range(0, y0 + ny - 1):
			for x in range(x0 + 1, x0 + nx - 1):
				var c := x - x0 + (y - y0) * row + (z - z0) * layer
				if not kind[c]:
					continue
				var part := 2 if kind[c] == LEAF else (0 if is_trunk[c] else 1)
				var shown := PackedInt32Array()
				for i in 6:
					var next := c + moves[i]
					if not kind[next] or (full_wood and part < (2 if kind[next] == LEAF else (0 if is_trunk[next] else 1))):
						shown.append(i)
				if shown.is_empty():
					continue
				var open := 0.0 # how much open sky the block sees
				for i in 26:
					var ray := rays[i]
					var gap := reach
					var at := Vector3i(x - x0, y - y0, z - z0)
					for k in range(1, reach + 1):
						at += ray
						if at.x < 0 or at.y < 0 or at.z < 0 or at.x >= nx or at.y >= ny or at.z >= nz:
							break
						if kind[at.x + at.y * row + at.z * layer]:
							gap = k - 1
							break
					open += weights[i] * gap / reach
				open /= total
				var speck := _hash(x, y, z, tree_seed) - 0.5
				var color: Color
				if ring_at[c]:
					color = _pick_color(rings, (0.8 if ring_at[c] == 1 else 0.45) + speck * 0.2)
				elif kind[c] == LEAF:
					var light := 0.1 + open * 1.05 + (_hash(tree_seed, owner[c], 7, 7) - 0.5) * 0.14 + speck * 0.14
					color = _pick_color(leaves, light)
				else:
					var light := 0.32 + open * 0.4 + (tone[c] - 0.5) * lerpf(0.1, 0.65, rough) + speck * lerpf(0.03, 0.12, rough)
					color = _pick_color(barks, light)
				for i in shown:
					parts.append(part)
					parts.append(part)
					var first := verts.size()
					for q: Vector3i in quads[i]:
						verts.append(Vector3((x + q.x) * size, (y + q.y) * size, (z + q.z) * size))
						normals.append(Vector3(sides[i]))
						colors.append(color)
					# Godot wants corners clockwise seen from outside, the opposite of tree.js.
					index.append_array([first, first + 2, first + 1, first, first + 3, first + 2])
	return _arrays(verts, normals, colors, index)


static func _arrays(verts: PackedVector3Array, normals: PackedVector3Array, colors: PackedColorArray, index: PackedInt32Array) -> Array:
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_INDEX] = index
	return arrays


static func _poly_arrays(tree_seed: int, tree: Dictionary, o: Dictionary, parts: Array) -> Array:
	var rough: float = o.rough / 100.0
	var full: float = o.fullness / 100.0
	var twist: float = o.twist / 100.0
	var barks := _barks(o)
	var leaves := _ramp(o.leaf, 9, 0.4, 1.55, 0.06)
	var rings := _rings(o)
	var verts := []
	var normals := []
	var colors := []
	var drawing := [0] # the part being drawn, in a list so `face` sees it change
	var face := func(a: Array, b: Array, c: Array, color: Color) -> void:
		parts.append(drawing[0])
		var n := _facing(a, b, c)
		var normal := Vector3(n[0], n[1], n[2])
		for p in [a, b, c]:
			verts.append(Vector3(p[0], p[1], p[2]))
			normals.append(normal)
			colors.append(color)

	var cut_face := func(middle: Array, corners: Array) -> void:
		for j in corners.size():
			var corner := _add(corners[j], middle, -1.0)
			var other := _add(corners[(j + 1) % corners.size()], middle, -1.0)
			face.call(middle, _add(middle, corner, 0.35), _add(middle, other, 0.35), _pick_color(rings, 0.9))
			for band in [[0.35, 0.7, 0.1], [0.7, 1.0, 0.5]]:
				var color := _pick_color(rings, band[2])
				face.call(_add(middle, corner, band[0]), _add(middle, corner, band[1]), _add(middle, other, band[1]), color)
				face.call(_add(middle, corner, band[0]), _add(middle, other, band[1]), _add(middle, other, band[0]), color)

	for branch in tree.branches:
		var pts: Array = branch.pts
		var id: int = branch.id
		var cut_end: bool = branch.get("cutEnd", false)
		drawing[0] = 1 if branch.level else 0
		var last := pts.size() - 1
		var root: bool = branch.level == 0 and id != 1
		var skin := leaves if o.get("type", "") == "willow" and id > 5000 and o.state == "alive" else barks
		var sides := 9 if id == 1 else (4 if branch.level == 2 else 6)
		var steps := mini(last, 9 if id == 1 else (8 if root else (3 if branch.level == 2 else 5)))
		var u := []
		var ring := []
		var along := 0.0
		var before := []
		for i in steps + 1:
			var k := roundi(float(i * last) / steps)
			var p: Array = pts[k].p
			var r: float = pts[k].r * (0.4 if root and i == 0 else 1.0)
			var dir := _unit(_add(pts[mini(k + 1, last)].p, pts[maxi(k - 1, 0)].p, -1.0))
			if u:
				u = _unit(_add(u, dir, -_dot(u, dir)))
			else:
				u = _unit(_cross(dir, [1.0, 0.0, 0.0] if absf(dir[0]) < 0.9 else [0.0, 0.0, 1.0]))
			var w := _cross(dir, u)
			var next := []
			if before:
				along += _len(_add(p, before, -1.0))
			for j in sides:
				var turn := TAU * (float(j) / sides + along * twist * 0.12)
				var bumps := (_hash(tree_seed, id, j, 50) - 0.5) * 0.4 + (_hash(tree_seed, id, j, 60 + i) - 0.5) * 0.25
				var out := maxf(r, 0.03) * (1.0 + bumps * rough)
				next.append(_add(_add(p, u, cos(turn) * out), w, sin(turn) * out))
			for j in sides:
				var j2 := (j + 1) % sides
				if ring:
					var bark := _hash(tree_seed, id, j, 80 + floori(i / 2.0))
					var light: float = 0.5 + 0.15 * _facing(ring[j], ring[j2], next[j2])[1] + (bark - 0.5) * lerpf(0.1, 0.65, rough)
					face.call(ring[j], ring[j2], next[j2], _pick_color(skin, light))
					face.call(ring[j], next[j2], next[j], _pick_color(skin, light))
				if i == steps and not cut_end:
					face.call(next[j], next[j2], _add(p, dir, r), _pick_color(skin, 0.5))
				if root and i == 0:
					face.call(next[j2], next[j], _add(p, dir, -r), _pick_color(barks, 0.5))
			if i == steps and cut_end:
				cut_face.call(p, next)
			if i == 0 and branch.get("cutStart", false):
				var backwards := next.duplicate()
				backwards.reverse()
				cut_face.call(p, backwards)
			ring = next
			before = p

	drawing[0] = 2
	var clumps: Array = tree.clumps
	var low := INF
	var high := -INF
	for clump in clumps:
		low = minf(low, clump.p[1])
		high = maxf(high, clump.p[1])
	var height_range := high - low if high != low else 1.0
	var outline := [[0.0, 0.0]]
	outline.append_array(LEAF_SHAPES[o.leafShape])
	outline.append([0.0, 1.0])
	for k in range(LEAF_SHAPES[o.leafShape].size() - 1, -1, -1):
		outline.append([-LEAF_SHAPES[o.leafShape][k][0], LEAF_SHAPES[o.leafShape][k][1]])
	var area := 0.0
	for k in outline.size():
		var q: Array = outline[(k + 1) % outline.size()]
		area += (outline[k][0] * q[1] - q[0] * outline[k][1]) / 2.0
	var cover := lerpf(0.5, 1.2, full) * sqrt(0.55 / area)
	var draw_leaf := func(stem: Array, ahead: Array, n: Array, length: float, light_for: Callable) -> void:
		var side := _unit(_cross(ahead, n))
		var top := _cross(side, ahead)
		var edges := []
		for q in outline:
			edges.append(_add(_add(stem, side, q[0] * length), ahead, q[1] * length))
		var middle := _add(_add(stem, side, 0.0 * length), ahead, 0.45 * length)
		var bulge: float = length * 0.25 * o.leafThick / 100.0
		var light: float = light_for.call(top)
		var above := _add(middle, top, bulge)
		var below := _add(middle, top, -bulge)
		var top_color := _pick_color(leaves, light)
		var under_color := _pick_color(leaves, light - 0.06)
		for k in edges.size():
			var q2: Array = edges[(k + 1) % edges.size()]
			face.call(edges[k], q2, above, top_color)
			face.call(q2, edges[k], below, under_color)

	var ball := _ball()
	for i in clumps.size():
		var clump: Dictionary = clumps[i]
		var near := []
		for j in clumps.size():
			if j != i and _len(_add(clump.p, clumps[j].p, -1.0)) < (clump.r + clumps[j].r) * 1.2:
				near.append(clumps[j])
		var turn := _hash(tree_seed, i, 0, 100) * TAU
		var shift := (_hash(tree_seed, i, 1, 100) - 0.5) * 0.14
		var surface := func(d: Array) -> Array:
			var q := _add(clump.p, d, clump.r)
			var r: float = clump.r * (1.0 + (_noise(q[0] * 1.6, q[1] * 1.6, q[2] * 1.6, tree_seed) - 0.5) * 0.4)
			return _add(clump.p, [d[0], d[1] * _tallness(d[1]), d[2]], r)
		var light_at := func(p: Array, n: Array) -> float:
			var gap := 2.0
			for other in near:
				gap = minf(gap, _depth(p, other))
			return 0.08 + 0.21 * (n[1] + 1.0) + 0.18 * (p[1] - low) / height_range + 0.25 * clampf(gap - 0.9, 0.0, 1.0) + shift

		var cos_turn := cos(turn)
		var sin_turn := sin(turn)
		for j in ball.size():
			var corners := []
			var hidden := true
			for d in ball[j]:
				var p: Array = surface.call([d[0] * cos_turn - d[2] * sin_turn, d[1], d[0] * sin_turn + d[2] * cos_turn])
				corners.append(p)
				hidden = hidden and _inside_any(p, near, 0.85)
			if hidden:
				continue
			var a: Array = corners[0]
			var middle := _add(_add(a, _add(corners[1], a, -1.0), 1.0 / 3.0), _add(corners[2], a, -1.0), 1.0 / 3.0)
			var light: float = light_at.call(middle, _facing(a, corners[1], corners[2])) - 0.12 + (_hash(tree_seed, i, j, 110) - 0.5) * 0.08
			face.call(a, corners[1], corners[2], _pick_color(leaves, light))

		var size: float = o.leafSize / 100.0 * tree.leafScale
		var count := roundi(TAU * 2.0 * clump.r * clump.r / (size * size) * cover)
		for j in count:
			var y := 1.0 - 2.0 * (j + 0.5) / count
			var a := turn + j * 2.39996
			var flat := sqrt(1.0 - y * y)
			var d := [cos(a) * flat, y, sin(a) * flat]
			var p: Array = surface.call(d)
			if _inside_any(p, near, 1.0):
				continue
			var n := _unit([d[0], d[1] / _tallness(d[1]), d[2]])
			var hang := [(_hash(tree_seed, i, j, 120) - 0.5) * 1.6, -1.0, (_hash(tree_seed, i, j, 121) - 0.5) * 1.6]
			var slope := _unit(_add(hang, n, -_dot(hang, n)))
			var lift: float = lerpf(0.1, 0.5, _hash(tree_seed, i, j, 122)) * (1.0 - 0.6 * maxf(0.0, n[1]))
			var ahead := _add(_add([0.0, 0.0, 0.0], slope, cos(lift)), n, sin(lift))
			var length := size * lerpf(0.8, 1.2, _hash(tree_seed, i, j, 123))
			var stem := _add(_add(p, n, 0.12 * length), ahead, -0.3 * length)
			draw_leaf.call(stem, ahead, n, length, func(top: Array) -> float: return light_at.call(p, top) + 0.05 + (_hash(tree_seed, i, j, 124) - 0.5) * 0.16)

	var style: Dictionary = LEAFY.get(o.get("type", ""), {})
	var tree_top: float = tree.branches[0].pts[-1].p[1]
	for branch in _leafy_of(tree, o):
		var id: int = branch.id
		var pts: Array = branch.pts
		var last := pts.size() - 1
		var is_round: bool = style.get("round", false) or id == 2
		var length := 0.0
		for k in range(1, pts.size()):
			length += _len(_add(pts[k].p, pts[k - 1].p, -1.0))
		var shift := (_hash(tree_seed, id, 1, 100) - 0.5) * 0.14
		var light_at := func(p: Array, n: Array, s: float) -> float:
			return 0.1 + 0.17 * (n[1] + 1.0) + 0.15 * p[1] / tree_top + 0.2 * s + shift
		var spot := func(s: float) -> Dictionary:
			var k := mini(last - 1, floori(s * last))
			var t := s * last - k
			var line := _add(pts[k + 1].p, pts[k].p, -1.0)
			var dir := _unit(line)
			var side := _unit(_cross(dir, ([1.0, 0.0, 0.0] if absf(dir[0]) < 0.9 else [0.0, 0.0, 1.0]) if is_round else [0.0, 1.0, 0.0]))
			return {"p": _add(pts[k].p, line, t), "w": lerpf(pts[k].w, pts[k + 1].w, t), "dir": dir, "side": side, "up": _cross(side, dir)}

		if CONIFERS.has(o.get("type", "")) and not is_round:
			var before := {}
			for i in 6:
				var here: Dictionary = spot.call(i / 5.0)
				var now := {"p": _add(here.p, here.up, 0.06)}
				now.left = _add(_add(here.p, here.side, -1.0 * here.w * 0.85), here.up, -here.w * 0.3)
				now.right = _add(_add(here.p, here.side, here.w * 0.85), here.up, -here.w * 0.3)
				if before:
					for quad in [[before.p, before.right, now.right, now.p, 0.12], [before.left, before.p, now.p, now.left, 0.12],
							[now.p, now.right, before.right, before.p, -0.05], [now.left, now.p, before.p, before.left, -0.05]]:
						var color := _pick_color(leaves, light_at.call(here.p, _facing(quad[0], quad[1], quad[2]), i / 5.0) - quad[4])
						face.call(quad[0], quad[1], quad[2], color)
						face.call(quad[0], quad[2], quad[3], color)
				before = now

		var count := maxi(16 if id == 2 else 3, roundi(length / (o.leafSize / 100.0 * tree.leafScale * style.every * lerpf(1.3, 0.7, full))))
		var sides := 1 if is_round else 2
		for j in count * sides:
			var s := (floori(float(j) / sides) + 0.5) / count
			var here: Dictionary = spot.call(s)
			if here.w < 0.01:
				continue
			var a := j * 2.39996 if is_round else j % 2 * PI
			var outward := _add(_add([0.0, 0.0, 0.0], here.side, cos(a)), here.up, sin(a))
			var ahead := _unit(_add(_add(_add([0.0, 0.0, 0.0], outward, style.out), here.dir, style.along * lerpf(0.8, 1.2, _hash(tree_seed, id, j, 120))), [0.0, -1.0, 0.0], style.down + (_hash(tree_seed, id, j, 121) - 0.5) * 0.3))
			draw_leaf.call(here.p, ahead, outward if is_round else here.up, here.w * lerpf(0.8, 1.2, _hash(tree_seed, id, j, 122)),
				func(top: Array) -> float: return light_at.call(here.p, top, s) + 0.05 + (_hash(tree_seed, id, j, 123) - 0.5) * 0.16)

	var index := PackedInt32Array()
	for k in range(0, verts.size(), 3):
		index.append_array([k, k + 2, k + 1]) # clockwise, as Godot wants
	return _arrays(PackedVector3Array(verts), PackedVector3Array(normals), PackedColorArray(colors), index)


# tree.js's BALL: 80 triangles, each three directions from the middle.
static func _ball() -> Array:
	var g := (1.0 + sqrt(5.0)) / 2.0
	var corners := []
	for v in [[-1.0, g, 0.0], [1.0, g, 0.0], [-1.0, -g, 0.0], [1.0, -g, 0.0], [0.0, -1.0, g], [0.0, 1.0, g], [0.0, -1.0, -g], [0.0, 1.0, -g], [g, 0.0, -1.0], [g, 0.0, 1.0], [-g, 0.0, -1.0], [-g, 0.0, 1.0]]:
		corners.append(_unit(v))
	var out := []
	for f in [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
			[3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]:
		var a: Array = corners[f[0]]
		var b: Array = corners[f[1]]
		var c: Array = corners[f[2]]
		var ab := _unit(_add(a, b))
		var bc := _unit(_add(b, c))
		var ca := _unit(_add(c, a))
		out.append_array([[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]])
	return out


static func _tallness(y: float) -> float:
	return 0.85 if y > 0.0 else 0.6


static func _depth(p: Array, clump: Dictionary) -> float:
	var x: float = p[0] - clump.p[0]
	var y: float = p[1] - clump.p[1]
	var z: float = p[2] - clump.p[2]
	y /= _tallness(y)
	return sqrt(x * x + y * y + z * z) / clump.r


static func _inside_any(p: Array, clumps: Array, limit: float) -> bool:
	for clump in clumps:
		if _depth(p, clump) < limit:
			return true
	return false


static func _facing(a: Array, b: Array, c: Array) -> Array:
	return _unit(_cross(_add(b, a, -1.0), _add(c, a, -1.0)))


static func _pick_color(list: Array[Color], light: float) -> Color:
	return list[floori(clampf(light, 0.0, 0.999) * list.size())]


# Turns tree_arrays' result into a mesh that shows its colours.
static func arrays_to_mesh(arrays: Array) -> ArrayMesh:
	var material := StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.vertex_color_is_srgb = true
	material.roughness = 1.0
	material.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mesh.surface_set_material(0, material)
	return mesh


static func _pick_tree(tree_seed: int, look: Dictionary) -> Dictionary:
	var o := look.duplicate()
	for i in RANGES.size():
		var key: String = RANGES[i]
		var low: float = look[key][0]
		var high: float = look[key][1]
		var r := _hash(tree_seed, i, 0, 1)
		if STEPS.has(key):
			var step: float = STEPS[key]
			o[key] = low + floorf(r * (floorf((high - low) / step) + 1.0)) * step
		else:
			o[key] = lerpf(low, high, r)
	return o


static func _grow_tree(tree_seed: int, o: Dictionary) -> Dictionary:
	var rnd := func(id: int, k: int) -> float: return _hash(tree_seed, id, k, 0)
	var branches := []
	var clumps := []
	var height: float = o.height
	var shape: String = o.crown
	var twist: float = o.twist / 100.0
	var spread: float = o.roots / 100.0
	var base: float = height * o.bare / 100.0
	var type: String = o.get("type", "")
	var conifer: Dictionary = CONIFERS.get(type, {})
	var palm := type == "palm"
	var leaf_size: float = o.leafSize / 50.0
	var half: float = o.width / 2.0
	var r0: float = o.thickness / 2.0
	var top := maxf(height * 0.6, height - half * 0.4) if palm else height * (0.97 if conifer else 0.9)
	var puff := 0.19 * minf(o.width, (height - base) * 1.2)
	var puff_at := func(u: float) -> float: return puff * lerpf(0.5, 1.0, _crown(shape, u))
	var lean_dir: float = rnd.call(1, 0) * TAU
	var coil_dir: float = rnd.call(1, 1) * TAU

	var trunk_at := func(t: float) -> Array:
		var lean: float = o.lean / 100.0 * height * 0.4 * pow(t, 1.4)
		var coil := twist * height * 0.07 * minf(1.0, t * 2.5)
		var a := coil_dir + t * 8.0
		return [cos(lean_dir) * lean + cos(a) * coil, t * top, sin(lean_dir) * lean + sin(a) * coil]
	var fork := base / top
	var trunk_r := func(t: float) -> float:
		return r0 * (lerpf(1.0, 0.7, t) if palm else (1.0 - 0.08 * t / fork if t < fork else lerpf(0.92, 0.25, (t - fork) / (1.0 - fork)))) + r0 * 0.4 * spread * exp(-t * top / r0)

	var edge := func(u: float, a: float) -> Array:
		var y := lerpf(base + puff * 0.9, height - puff * 0.85, u)
		var c: Array = trunk_at.call(minf(1.0, y / top))
		var uneven := lerpf(0.8, 1.15, _noise(cos(a) * 1.5, u * 3.0, sin(a) * 1.5, tree_seed))
		var out := maxf(0.0, half * _crown(shape, u) * uneven - puff_at.call(u) * 0.7)
		return [c[0] + cos(a) * out, y, c[2] + sin(a) * out]

	var starts := []
	var grow := func(id: int, level: int, from: Array, to: Array, first: Array, r: float, u: float, on: int, at: int, leafy: float) -> void: # on = 0 means it isn't on a branch
		var length := _len(_add(to, from, -1.0))
		var n := maxi(3, roundi(length / 0.25))
		var mid := _add(from, first, length * 0.45)
		var pts := []
		for i in n + 1:
			var s := float(i) / n
			var sway := length * lerpf(0.15, 0.5, twist) * sin(PI * s)
			var p := [0.0, 0.0, 0.0]
			for k in 3:
				p[k] = pow(1.0 - s, 2.0) * from[k] + 2.0 * s * (1.0 - s) * mid[k] + s * s * to[k] + (_noise(s * 3.0, id, k, tree_seed) - 0.5) * sway
			pts.append({"p": p, "r": r * lerpf(1.0, 0.4, s), "w": leafy * (s / 0.2 if s < 0.2 else lerpf(1.0, 0.4, (s - 0.2) / 0.8))})
		branches.append({"id": id, "level": level, "pts": pts, "on": on, "at": at})
		if not leafy:
			clumps.append({"on": id, "p": to, "r": puff_at.call(u) * lerpf(0.75, 1.2, rnd.call(id, 8))})
		if level == 1:
			for i in range(1, pts.size()):
				starts.append({"p": pts[i].p, "r": pts[i].r, "d": _unit(_add(pts[i].p, pts[i - 1].p, -1.0)), "on": id, "at": i})

	var trunk := []
	for i in 25:
		trunk.append({"p": trunk_at.call(i / 24.0), "r": trunk_r.call(i / 24.0)})
	branches.append({"id": 1, "level": 0, "pts": trunk, "on": 0, "at": 0})
	var end: Dictionary = trunk[24]
	var tip: float = puff_at.call(1.0)
	if conifer:
		grow.call(2, 2, end.p, [end.p[0], height, end.p[2]], [0.0, 1.0, 0.0], end.r, 1.0, 0, 0, 0.5 * leaf_size)
	elif not palm:
		clumps.append({"on": 1, "p": end.p, "r": tip * 1.2})
		grow.call(2, 2, end.p, [end.p[0], height - tip * 0.85, end.p[2]], [0.0, 1.0, 0.0], end.r, 1.0, 0, 0, 0.0)
	for q in trunk:
		if q.p[1] > base:
			starts.append({"p": q.p, "r": q.r, "d": [0.0, 1.0, 0.0], "on": 0, "at": 0})

	for i in (5 if spread else 0):
		var id := 20 + i
		var a: float = lean_dir + TAU * (i + rnd.call(id, 0) * 0.6) / 5.0
		var length: float = r0 * lerpf(1.5, 6.0, spread) * lerpf(0.7, 1.2, rnd.call(id, 1))
		var pts := []
		for k in 11:
			var s := k / 10.0
			var turn := a + (_noise(s * 2.0, id, 0.0, tree_seed) - 0.5) * 1.6 * s
			var out := r0 * 0.6 + length * s
			pts.append({"p": [cos(turn) * out, r0 * lerpf(1.0, 2.4, spread) * pow(1.0 - s, 3.0) - r0 * 0.3 * s * s, sin(turn) * out], "r": r0 * lerpf(0.6, 0.28, s)})
		branches.append({"id": id, "level": 0, "pts": pts, "on": 0, "at": 0})

	if palm:
		var count := int(o.branches) * 2
		for i in range(1, count + 1):
			var id := 100 + i
			var e := (i - 0.5) / count
			var a: float = rnd.call(1, 3) * TAU + i * 2.39996 + (rnd.call(id, 0) - 0.5) * 0.4
			var long: float = half * lerpf(0.85, 1.15, rnd.call(id, 1))
			var out := long * lerpf(0.45, 0.95, sqrt(e))
			var to := _add(end.p, [cos(a) * out, long * lerpf(0.6, -0.65, e), sin(a) * out])
			grow.call(id, 1, end.p, to, _unit([cos(a), lerpf(1.6, 0.5, e), sin(a)]), minf(0.08, end.r * 0.4), 1.0, 0, 0, long * 0.32 * leaf_size)
		return {"branches": branches, "clumps": clumps, "leafScale": 1.0}
	if conifer:
		var layers := maxi(3, roundi((height - base) / conifer.gap * lerpf(0.7, 1.3, o.fullness / 100.0)))
		for k in layers:
			for j in int(o.branches):
				var id := 100 + k * 20 + j
				var u := clampf((k + (rnd.call(id, 0) - 0.5) * 0.5) / (layers - 1), 0.0, 1.0)
				var y := lerpf(base, top * 0.98, u)
				var a: float = rnd.call(1, 3) * TAU + k * 2.39996 + TAU * (j + (rnd.call(id, 1) - 0.5) * 0.5) / o.branches
				var start: Array = trunk_at.call(y / top)
				var out := maxf(0.2, half * _crown(shape, u) * lerpf(0.75, 1.1, rnd.call(id, 2)))
				var to := [start[0] + cos(a) * out, maxf(0.15, y + out * (conifer.rise + 0.3 * (u - 0.5))), start[2] + sin(a) * out]
				grow.call(id, 1, start, to, _unit([cos(a), 0.15, sin(a)]), minf(trunk_r.call(y / top) * 0.4, 0.02 + out * 0.015), u, 0, 0, (0.25 + out * conifer.wide) * leaf_size)
		return {"branches": branches, "clumps": clumps, "leafScale": 1.0}

	for i in range(1, int(o.branches) + 1):
		var id := 100 + i
		var u := lerpf(0.1, 0.85, fmod(rnd.call(1, 2) + i * 0.5698, 1.0))
		var a := TAU * fmod(rnd.call(1, 3) + i * 0.7549, 1.0)
		var to: Array = edge.call(u, a)
		var run := sqrt(to[0] * to[0] + to[2] * to[2])
		var y := clampf(to[1] - run * lerpf(0.4, 0.9, rnd.call(id, 0)), base * 0.85, top * 0.9)
		var start: Array = trunk_at.call(y / top)
		var first := _unit(_add(_unit(_add(to, start, -1.0)), [cos(a), lerpf(0.0, 0.8, rnd.call(id, 1)), sin(a)], 0.7))
		grow.call(id, 1, start, to, first, trunk_r.call(y / top) * 0.6, u, 0, 0, 0.0)
	var twigs: float = half * (height - base) / pow(puff, 2.0) * lerpf(0.5, 3.0, o.fullness / 100.0)
	for i in range(1, floori(twigs) + 1):
		var id := 1000 + i
		var u := fmod(rnd.call(2, 2) + i * 0.5698, 1.0)
		var a := TAU * fmod(rnd.call(2, 3) + i * 0.7549, 1.0)
		if rnd.call(id, 5) > _crown(shape, u) + 0.5 or rnd.call(id, 6) > 0.35 + u * 4.0:
			continue
		var to: Array = edge.call(u, a)
		var q: Dictionary
		var lowest := INF
		for next in starts:
			var far := _len(_add(to, next.p, -1.0))
			var cost := far + maxf(0.0, next.p[1] - to[1] + far * 0.4)
			if cost < lowest:
				lowest = cost
				q = next
		grow.call(id, 2, q.p, to, _unit(_add(q.d, _unit(_add(to, q.p, -1.0)))), q.r * 0.6, u, q.on, q.at, 0.0)
	var strands: float = half * 18.0 * lerpf(0.6, 1.4, o.fullness / 100.0) if type == "willow" else 0.0
	for i in range(1, floori(strands) + 1):
		var id := 5000 + i
		var u := lerpf(0.15, 0.8, fmod(rnd.call(3, 2) + i * 0.5698, 1.0))
		var a := TAU * fmod(rnd.call(3, 3) + i * 0.7549, 1.0)
		var over: Array = edge.call(u, a)
		var q: Dictionary
		var nearest := INF
		for next in starts:
			var far := _len(_add(over, next.p, -1.0))
			if next.on and far < nearest:
				nearest = far
				q = next
		var to := [over[0] + cos(a) * 0.4, maxf(0.3, over[1] * lerpf(0.12, 0.55, rnd.call(id, 0))), over[2] + sin(a) * 0.4]
		grow.call(id, 2, q.p, to, _unit(_add(_add(over, q.p, -1.0), [cos(a) * 0.5, 0.6, sin(a) * 0.5])), minf(q.r * 0.5, 0.03), u, q.on, q.at, 0.6 * leaf_size)
	return {"branches": branches, "clumps": clumps, "leafScale": 1.0}


static func _age_tree(tree_seed: int, tree: Dictionary, o: Dictionary) -> Dictionary:
	var age: float = o.age
	var type: String = o.get("type", "")
	if age == 70.0:
		return tree
	var young := minf(1.0, age / 70.0)
	var old := maxf(0.0, (age - 70.0) / 30.0)
	var top: float = tree.branches[0].pts[-1].p[1]
	var size := lerpf(0.1, 1.0, pow(young, 1.2)) + 0.06 * old
	var wide := size * lerpf(0.5, 1.0, young) * (1.0 + 0.6 * old)
	var aged := {}
	for branch in tree.branches:
		var id: int = branch.id
		var level: int = branch.level
		var first: Array = branch.pts[0].p
		var has_parent: bool = aged.has(branch.on)
		var late := _hash(tree_seed, id, 20, 0)
		var born := 0.0
		if id > 2 and level == 0:
			born = 0.15
		elif level == 1 and CONIFERS.has(type):
			born = -0.1
		elif level == 1:
			born = lerpf(0.1, 0.4, first[1] / top) + late * 0.1
		elif id > 2:
			born = maxf(aged[branch.on].born + 0.1 if has_parent else 0.0, lerpf(0.3, 0.75, late))
		var grown := 1.0 if id <= 2 or (type == "palm" and level == 1) else clampf((young - born) / (1.0 - born), 0.0, 1.0)
		if not grown or (branch.on and not has_parent):
			continue
		var start: Array = aged[branch.on].pts[branch.at].p if has_parent else _add([0.0, 0.0, 0.0], first, size)
		var reach := size * sqrt(grown)
		var leafy := 0.0 if type != "palm" and _hash(tree_seed, id, 21, 0) < old * 0.55 else size * lerpf(1.6, 1.0, young) * lerpf(0.5, 1.0, grown)
		var pts := []
		for q in branch.pts:
			pts.append({"p": _add(start, _add(q.p, first, -1.0), reach), "r": q.r * wide * lerpf(0.6, 1.0, grown), "w": q.get("w", 0.0) * leafy})
		aged[id] = {"id": id, "level": level, "on": branch.on, "at": branch.at, "born": born, "grown": grown, "pts": pts}
	var least: float = o.block / 100.0 * 0.8 if o.style == "voxel" and young < 1.0 else 0.0
	var clumps := []
	for clump in tree.clumps:
		if aged.has(clump.on) and _hash(tree_seed, clump.on, 21, 0) >= old * 0.55:
			var branch: Dictionary = aged[clump.on]
			clumps.append({"on": clump.on, "p": branch.pts[-1].p, "r": maxf(least, clump.r * size * lerpf(1.6, 1.0, young) * lerpf(0.5, 1.0, branch.grown))})
	return {"branches": aged.values(), "clumps": clumps, "leafScale": lerpf(0.35, 1.0, young)}


static func _cut_tree(tree_seed: int, tree: Dictionary, o: Dictionary) -> Dictionary:
	var branches: Array = tree.branches
	if o.state == "alive":
		return tree
	if o.state == "dead":
		var left := {}
		for b in branches:
			if (b.level == 2 and _hash(tree_seed, b.id, 22, 0) > 0.6) or (b.on and b.at >= left[b.on].pts.size()):
				continue
			var share := 1.0 if b.level == 0 else lerpf(0.7 if b.level == 1 else 0.4, 1.0, _hash(tree_seed, b.id, 23, 0))
			var broken: Dictionary = b.duplicate()
			broken.pts = b.pts.slice(0, maxi(2, roundi(b.pts.size() * share)))
			left[b.id] = broken
		return {"branches": left.values(), "clumps": [], "leafScale": tree.leafScale}
	var trunk: Dictionary = branches[0].duplicate()
	var top: float = trunk.pts[-1].p[1]
	var cut := minf(trunk.pts[0].r * 1.9, top * 0.35)
	var out := [trunk]
	if o.state.ends_with("stump"):
		trunk.pts = _between(trunk.pts, 0.0, cut)
		trunk.cutEnd = true
		for b in branches:
			if b.level == 0 and b.id != 1:
				out.append(b)
		return {"branches": out, "clumps": [], "leafScale": tree.leafScale}

	var end := lerpf(cut, top, 0.65)
	var log_pts := _between(trunk.pts, cut, end)
	var a: Array = log_pts[0].p
	var b_end: Array = log_pts[-1].p
	var x := _unit(_add(b_end, a, -1.0))
	var z := _unit(_cross(x, [0.0, 0.0, 1.0]))
	var y := _cross(z, x)
	var middle := _add(a, _add(b_end, a, -1.0), 0.5)
	var turned := func(pts: Array) -> Array:
		return pts.map(func(q: Dictionary) -> Dictionary:
			var v := _add(q.p, middle, -1.0)
			return {"p": [_dot(v, x), _dot(v, y), _dot(v, z)], "r": q.r})
	trunk.pts = turned.call(log_pts)
	trunk.cutStart = true
	trunk.cutEnd = true
	var drop := INF
	for q in trunk.pts:
		drop = minf(drop, q.p[1] - q.r * 0.9)
	for s in branches:
		var from: float = s.pts[0].p[1]
		if s.level != 1 or from <= lerpf(cut, end, 0.1) or from >= lerpf(cut, end, 0.85):
			continue
		var stub: Dictionary = s.duplicate()
		stub.pts = turned.call(s.pts.slice(0, maxi(3, roundi(s.pts.size() * 0.3))))
		stub.cutEnd = true
		if stub.pts[-1].p[1] > stub.pts[0].p[1]:
			out.append(stub)
	for s in out:
		s.pts = s.pts.map(func(q: Dictionary) -> Dictionary: return {"p": [q.p[0], q.p[1] - drop, q.p[2]], "r": q.r})
	return {"branches": out, "clumps": [], "leafScale": tree.leafScale}


static func _between(pts: Array, low: float, high: float) -> Array:
	var out := []
	for i in pts.size():
		var p: Array = pts[i].p
		if p[1] >= low and p[1] <= high:
			out.append({"p": p, "r": pts[i].r})
		if i + 1 == pts.size():
			continue
		var next: Dictionary = pts[i + 1]
		for height: float in [low, high]:
			if p[1] < height and next.p[1] > height:
				var t: float = (height - p[1]) / (next.p[1] - p[1])
				out.append({"p": _add(p, _add(next.p, p, -1.0), t), "r": lerpf(pts[i].r, next.r, t)})
	return out


# The branches with leaves all along them. Only living trees have any.
static func _leafy_of(tree: Dictionary, o: Dictionary) -> Array:
	if o.state != "alive":
		return []
	return tree.branches.filter(func(b: Dictionary) -> bool: return b.pts.any(func(q: Dictionary) -> bool: return q.get("w", 0.0) > 0.0))


static func _cuts_of(branch: Dictionary) -> Array:
	var pts: Array = branch.pts
	var out := []
	if branch.get("cutStart", false):
		out.append({"p": pts[0].p, "n": _unit(_add(pts[0].p, pts[1].p, -1.0))})
	if branch.get("cutEnd", false):
		out.append({"p": pts[-1].p, "n": _unit(_add(pts[-1].p, pts[-2].p, -1.0))})
	return out


static func _is_past(p: Array, cuts: Array, spare: float) -> bool:
	for cut in cuts:
		if _dot(_add(p, cut.p, -1.0), cut.n) > spare:
			return true
	return false


static func _crown(shape: String, u: float) -> float:
	match shape:
		"round":
			return sqrt(1.0 - 0.85 * pow(1.0 - u / 0.45 if u < 0.45 else (u - 0.45) / 0.55, 2.0))
		"wide top":
			return lerpf(0.3, 1.0, u / 0.75) if u < 0.75 else sqrt(1.0 - 0.7 * pow((u - 0.75) / 0.25, 2.0))
	return 1.0 - 0.85 * u # pointed


static func _blend(a: String, b: String, t: float) -> String:
	var out := "#"
	for i in [1, 3, 5]:
		out += "%02x" % roundi(lerpf(a.substr(i, 2).hex_to_int(), b.substr(i, 2).hex_to_int(), t))
	return out


static func _barks(o: Dictionary) -> Array[Color]:
	return _ramp(_blend(o.bark, "#948f88", 0.6) if o.state.begins_with("dead") else o.bark, 7, 0.5, 1.4, 0.015)


static func _rings(o: Dictionary) -> Array[Color]:
	return _ramp(_blend(o.bark, "#e6c48f", 0.7), 3, 0.75, 1.1, 0.0)


# Colours come back as sRGB, not linear like tree.js's: Godot stores them in 8 bits, which would spoil dark linear ones.
static func _ramp(hex: String, n: int, darkest: float, lightest: float, shift: float) -> Array[Color]:
	var r := hex.substr(1, 2).hex_to_int() / 255.0
	var g := hex.substr(3, 2).hex_to_int() / 255.0
	var b := hex.substr(5, 2).hex_to_int() / 255.0
	var top := maxf(r, maxf(g, b))
	var spread := top - minf(r, minf(g, b))
	var sat := spread / top if top else 0.0
	var hue := 0.0
	if spread:
		hue = fmod(((g - b) / spread if top == r else (2.0 + (b - r) / spread if top == g else 4.0 + (r - g) / spread)) / 6.0 + 1.0, 1.0)
	var out: Array[Color] = []
	for i in n:
		var t := i / float(n - 1)
		var k := t * 2.0 - 1.0
		var gap := fmod((0.62 if k < 0.0 else 0.16) - hue + 1.5, 1.0) - 0.5
		var h := hue + clampf(gap, -shift, shift) * absf(k)
		var s := clampf(sat * lerpf(1.12, 0.82, t), 0.0, 1.0)
		var v := clampf(top * (lerpf(1.0, darkest, -k) if k < 0.0 else lerpf(1.0, lightest, k)), 0.0, 1.0)
		var rgb := [5.0, 3.0, 1.0].map(func(m: float) -> float:
			var q := fmod(m + h * 6.0 + 6.0, 6.0)
			return pow(v - v * s * clampf(minf(q, 4.0 - q), 0.0, 1.0), 2.2))
		out.append(Color(rgb[0], rgb[1], rgb[2]).linear_to_srgb())
	return out


static func _add(a: Array, b: Array, k := 1.0) -> Array:
	return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]


static func _dot(a: Array, b: Array) -> float:
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


static func _cross(a: Array, b: Array) -> Array:
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


static func _len(v: Array) -> float:
	return sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])


static func _unit(v: Array) -> Array:
	var l := _len(v)
	return [v[0] / l, v[1] / l, v[2] / l] if l else v


# The same 0-1 number as tree.js's hash. Its big multipliers are written here minus 2^32, so the sums stay in range.
static func _hash(a: int, b: int, c: int, d: int) -> float:
	var h := _mix(_mix(_mix(_mix(1779033703, a), b), c), d)
	h = ((h ^ (h >> 16)) * -2048144789) & 0xFFFFFFFF
	h = ((h ^ (h >> 13)) * -1028477387) & 0xFFFFFFFF
	return (h ^ (h >> 16)) / 4294967296.0


static func _mix(h: int, n: int) -> int:
	h = ((h ^ (n & 0xFFFFFFFF)) * -862048943) & 0xFFFFFFFF
	return ((h << 13) | (h >> 19)) & 0xFFFFFFFF


static func _noise(x: float, y: float, z: float, noise_seed: int) -> float:
	var xi := floori(x)
	var yi := floori(y)
	var zi := floori(z)
	var fx := x - xi
	var fy := y - yi
	var fz := z - zi
	fx = fx * fx * (3.0 - 2.0 * fx)
	fy = fy * fy * (3.0 - 2.0 * fy)
	fz = fz * fz * (3.0 - 2.0 * fz)
	return lerpf(
		lerpf(
			lerpf(_hash(xi, yi, zi, noise_seed), _hash(xi + 1, yi, zi, noise_seed), fx),
			lerpf(_hash(xi, yi + 1, zi, noise_seed), _hash(xi + 1, yi + 1, zi, noise_seed), fx), fy),
		lerpf(
			lerpf(_hash(xi, yi, zi + 1, noise_seed), _hash(xi + 1, yi, zi + 1, noise_seed), fx),
			lerpf(_hash(xi, yi + 1, zi + 1, noise_seed), _hash(xi + 1, yi + 1, zi + 1, noise_seed), fx), fy), fz)
