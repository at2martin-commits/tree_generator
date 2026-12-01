using System;
using System.Collections.Generic;

// The C# version of tree.js, which explains each step. Change them together, keeping the sums in the same order, or their
// trees won't match. The page puts the look's settings in place of the LOOK comment below.
public static class TreeLook
{
    public class Range
    {
        public double low, high;
        public Range(double Low, double High) { low = Low; high = High; }
    }

    // A look has a lowest and highest value for each number.
    public class Look
    {
        public string type, style, state, crown, leafShape, bark, leaf;
        public Range age, height, thickness, lean, twist, rough, branches, bare, width, roots, fullness, leafSize, leafThick, block;
    }

    // One tree's settings.
    public class Settings
    {
        public int seed;
        public string type, style, state, crown, leafShape, bark, leaf;
        public double age, height, thickness, lean, twist, rough, branches, bare, width, roots, fullness, leafSize, leafThick, block;
    }

    /*LOOK*/

    // Picks the settings for one tree. You can change them before making it, such as Pick(seed).age = 30.
    public static Settings Pick(long seed)
    {
        Look look = MakeLook();
        Settings o = new Settings();
        o.seed = (int) seed; // only the last 32 bits count
        o.type = look.type;
        o.style = look.style;
        o.state = look.state;
        o.crown = look.crown;
        o.leafShape = look.leafShape;
        o.bark = look.bark;
        o.leaf = look.leaf;
        // The second number is the setting's place in tree.js's RANGES.
        o.height = Between(o.seed, 0, look.height, 0);
        o.thickness = Between(o.seed, 1, look.thickness, 0);
        o.lean = Between(o.seed, 2, look.lean, 0);
        o.twist = Between(o.seed, 3, look.twist, 0);
        o.rough = Between(o.seed, 4, look.rough, 0);
        o.branches = Between(o.seed, 5, look.branches, 1);
        o.bare = Between(o.seed, 6, look.bare, 0);
        o.width = Between(o.seed, 7, look.width, 0);
        o.roots = Between(o.seed, 8, look.roots, 0);
        o.fullness = Between(o.seed, 9, look.fullness, 0);
        o.block = Between(o.seed, 10, look.block, 12.5);
        o.leafSize = Between(o.seed, 11, look.leafSize, 0);
        o.leafThick = Between(o.seed, 12, look.leafThick, 0);
        o.age = Between(o.seed, 13, look.age, 0);
        return o;
    }

    static double Between(int seed, int place, Range range, double step)
    {
        double r = Hash(seed, place, 0, 1);
        if (step > 0) return range.low + Math.Floor(r * (Math.Floor((range.high - range.low) / step) + 1)) * step;
        return Lerp(range.low, range.high, r);
    }

    // ---- sums

    public struct V
    {
        public double x, y, z;
        public V(double X, double Y, double Z) { x = X; y = Y; z = Z; }
    }

    const double Tau = Math.PI * 2;

    static double Lerp(double a, double b, double t) { return a + (b - a) * t; }
    static double Clamp(double v, double lo, double hi) { return Math.Min(hi, Math.Max(lo, v)); }
    static double Mod(double a, double b) { return a % b; }
    static int Floor(double v) { return (int) Math.Floor(v); }
    static int Round(double v) { return (int) Math.Floor(v + 0.5); }
    static V Add(V a, V b, double k) { return new V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k); }
    static double Dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
    static V Cross(V a, V b) { return new V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
    static double Len(V v) { return Math.Sqrt(Dot(v, v)); }
    static V Unit(V v)
    {
        double l = Len(v);
        return l == 0 ? v : new V(v.x / l, v.y / l, v.z / l);
    }

    // The same 0-1 number every time for the same four whole numbers.
    static uint Mix(uint h, int n)
    {
        unchecked
        {
            h = (h ^ (uint) n) * 3432918353u;
            return (h << 13) | (h >> 19);
        }
    }
    static double Hash(int a, int b, int c, int d)
    {
        unchecked
        {
            uint h = Mix(Mix(Mix(Mix(1779033703u, a), b), c), d);
            h = (h ^ (h >> 16)) * 2246822507u;
            h = (h ^ (h >> 13)) * 3266489909u;
            return (h ^ (h >> 16)) / 4294967296.0;
        }
    }

    static double Ease(double t) { return t * t * (3 - 2 * t); }
    static double Noise(double x, double y, double z, int seed)
    {
        int xi = Floor(x), yi = Floor(y), zi = Floor(z);
        double fx = Ease(x - xi), fy = Ease(y - yi), fz = Ease(z - zi);
        double a = Lerp(Hash(xi, yi, zi, seed), Hash(xi + 1, yi, zi, seed), fx);
        double b = Lerp(Hash(xi, yi + 1, zi, seed), Hash(xi + 1, yi + 1, zi, seed), fx);
        double c = Lerp(Hash(xi, yi, zi + 1, seed), Hash(xi + 1, yi, zi + 1, seed), fx);
        double d = Lerp(Hash(xi, yi + 1, zi + 1, seed), Hash(xi + 1, yi + 1, zi + 1, seed), fx);
        return Lerp(Lerp(a, b, fy), Lerp(c, d, fy), fz);
    }

    // ---- shapes (see CROWNS, CLUMP_SHAPES, LEAFY, CONIFERS and LEAF_SHAPES in tree.js)

    static double Crown(string shape, double u)
    {
        if (shape == "round") return Math.Sqrt(1 - 0.85 * Math.Pow(u < 0.45 ? 1 - u / 0.45 : (u - 0.45) / 0.55, 2));
        if (shape == "wide top") return u < 0.75 ? Lerp(0.3, 1, u / 0.75) : Math.Sqrt(1 - 0.7 * Math.Pow((u - 0.75) / 0.25, 2));
        return 1 - 0.85 * u; // pointed
    }

    static double[] ClumpShape(string shape)
    {
        if (shape == "pointed") return new double[] { 0.6, 1.7, 1, 0.5 };
        if (shape == "long") return new double[] { 0, 1, 2, 0.5 };
        if (shape == "heart") return new double[] { 0.3, 0.9, 1.7, 0.4 };
        if (shape == "maple") return new double[] { 0.2, 1, 1, 1 };
        if (shape == "needles") return new double[] { 0.4, 1.3, 1.3, 0.9 };
        return new double[] { 0, 1, 1, 0.5 }; // round
    }

    // out, along, down, flat, droop, every, then 1 if it's round
    static double[] Leafy(string type)
    {
        if (type == "pine") return new double[] { 0.8, 0.9, -0.15, 0.5, 0.05, 0.35, 0 };
        if (type == "spruce") return new double[] { 0.9, 0.7, 0.35, 0.4, 0.35, 0.45, 0 };
        if (type == "fir") return new double[] { 1, 0.6, 0.1, 0.35, 0.15, 0.45, 0 };
        if (type == "willow") return new double[] { 0.45, 1, 0.2, 1, 0, 0.28, 1 };
        if (type == "palm") return new double[] { 1, 0.7, 0.55, 0.3, 0.6, 0.22, 0 };
        return new double[] { 0, 0, 0, 0, 0, 1, 0 };
    }

    static bool IsConifer(string type) { return type == "pine" || type == "spruce" || type == "fir"; }

    // rise, gap and wide
    static double[] Conifer(string type)
    {
        if (type == "pine") return new double[] { 0.3, 0.95, 0.42 };
        if (type == "spruce") return new double[] { -0.4, 0.7, 0.36 };
        return new double[] { -0.05, 0.65, 0.38 }; // fir
    }

    // ---- growing

    // A point on a branch: its place, thickness, and how far leaves reach from it.
    public struct P
    {
        public V p;
        public double r, w;
        public P(V Place, double R, double W) { p = Place; r = R; w = W; }
    }

    public class Branch
    {
        public int id, level, on, at; // on = 0 means it isn't on another branch
        public P[] pts;
        public bool cutStart, cutEnd;
        public double born, grown;
        public Branch(int Id, int Level, P[] Pts, int On, int At) { id = Id; level = Level; pts = Pts; on = On; at = At; }
    }

    public struct Clump
    {
        public int on;
        public V p;
        public double r;
        public Clump(int On, V Place, double R) { on = On; p = Place; r = R; }
    }

    public class Tree
    {
        public Branch[] branches;
        public Clump[] clumps;
        public double leafScale;
        public Tree(Branch[] Branches, Clump[] Clumps, double LeafScale) { branches = Branches; clumps = Clumps; leafScale = LeafScale; }
    }

    // Where a smaller branch can start, and the way the wood runs there.
    class Start
    {
        public V p, d;
        public double r;
        public int on, at;
        public Start(V Place, double R, V D, int On, int At) { p = Place; r = R; d = D; on = On; at = At; }
    }

    class Grower
    {
        Settings o;
        List<Branch> branches = new List<Branch>();
        List<Clump> clumps = new List<Clump>();
        List<Start> starts = new List<Start>();
        bool conifer, palm;
        double twist, spread, leafSize, half, r0, top, floorOfCrown, puff, leanDir, coilDir, fork;

        public Grower(Settings From)
        {
            o = From;
            twist = o.twist / 100;
            spread = o.roots / 100;
            conifer = IsConifer(o.type);
            palm = o.type == "palm";
            leafSize = o.leafSize / 50;
            half = o.width / 2;
            r0 = o.thickness / 2;
            top = palm ? Math.Max(o.height * 0.6, o.height - half * 0.4) : o.height * (conifer ? 0.97 : 0.9);
            floorOfCrown = o.height * o.bare / 100;
            puff = 0.19 * Math.Min(o.width, (o.height - floorOfCrown) * 1.2);
            leanDir = Rnd(1, 0) * Tau;
            coilDir = Rnd(1, 1) * Tau;
            fork = floorOfCrown / top;
        }

        double Rnd(int id, int k) { return Hash(o.seed, id, k, 0); }
        double PuffAt(double u) { return puff * Lerp(0.5, 1, Crown(o.crown, u)); }

        V TrunkAt(double t)
        {
            double lean = o.lean / 100 * o.height * 0.4 * Math.Pow(t, 1.4), coil = twist * o.height * 0.07 * Math.Min(1.0, t * 2.5), a = coilDir + t * 8;
            return new V(Math.Cos(leanDir) * lean + Math.Cos(a) * coil, t * top, Math.Sin(leanDir) * lean + Math.Sin(a) * coil);
        }

        double TrunkR(double t)
        {
            return r0 * (palm ? Lerp(1, 0.7, t) : t < fork ? 1 - 0.08 * t / fork : Lerp(0.92, 0.25, (t - fork) / (1 - fork))) + r0 * 0.4 * spread * Math.Exp(-t * top / r0);
        }

        V Edge(double u, double a)
        {
            double y = Lerp(floorOfCrown + puff * 0.9, o.height - puff * 0.85, u);
            V c = TrunkAt(Math.Min(1.0, y / top));
            double uneven = Lerp(0.8, 1.15, Noise(Math.Cos(a) * 1.5, u * 3, Math.Sin(a) * 1.5, o.seed));
            double reach = Math.Max(0.0, half * Crown(o.crown, u) * uneven - PuffAt(u) * 0.7);
            return new V(c.x + Math.Cos(a) * reach, y, c.z + Math.Sin(a) * reach);
        }

        double Bend(double a, double b, double c, double s, int id, int k, double sway)
        {
            return Math.Pow(1 - s, 2) * a + 2 * s * (1 - s) * b + s * s * c + (Noise(s * 3, id, k, o.seed) - 0.5) * sway;
        }

        void Grow(int id, int level, V start, V to, V first, double r, double u, int on, int at, double leafy)
        {
            double length = Len(Add(to, start, -1));
            int n = Math.Max(3, Round(length / 0.25));
            V mid = Add(start, first, length * 0.45);
            List<P> pts = new List<P>();
            for (int i = 0; i <= n; i++)
            {
                double s = (double) i / n, sway = length * Lerp(0.15, 0.5, twist) * Math.Sin(Math.PI * s);
                V p = new V(Bend(start.x, mid.x, to.x, s, id, 0, sway), Bend(start.y, mid.y, to.y, s, id, 1, sway), Bend(start.z, mid.z, to.z, s, id, 2, sway));
                pts.Add(new P(p, r * Lerp(1, 0.4, s), leafy * (s < 0.2 ? s / 0.2 : Lerp(1, 0.4, (s - 0.2) / 0.8))));
            }
            P[] made = pts.ToArray();
            branches.Add(new Branch(id, level, made, on, at));
            if (leafy == 0) clumps.Add(new Clump(id, to, PuffAt(u) * Lerp(0.75, 1.2, Rnd(id, 8))));
            if (level != 1) return;
            for (int i = 1; i <= n; i++) starts.Add(new Start(made[i].p, made[i].r, Unit(Add(made[i].p, made[i - 1].p, -1)), id, i));
        }

        public Tree Make()
        {
            List<P> pts = new List<P>();
            for (int i = 0; i <= 24; i++) pts.Add(new P(TrunkAt(i / 24.0), TrunkR(i / 24.0), 0));
            P[] trunk = pts.ToArray();
            branches.Add(new Branch(1, 0, trunk, 0, 0));
            P end = trunk[24];
            double tip = PuffAt(1);
            if (conifer) Grow(2, 2, end.p, new V(end.p.x, o.height, end.p.z), new V(0, 1, 0), end.r, 1, 0, 0, 0.5 * leafSize);
            else if (!palm)
            {
                clumps.Add(new Clump(1, end.p, tip * 1.2));
                Grow(2, 2, end.p, new V(end.p.x, o.height - tip * 0.85, end.p.z), new V(0, 1, 0), end.r, 1, 0, 0, 0);
            }
            foreach (P q in trunk)
            {
                if (q.p.y > floorOfCrown) starts.Add(new Start(q.p, q.r, new V(0, 1, 0), 0, 0));
            }
            if (spread > 0) GrowRoots();
            if (palm) GrowPalm(end);
            else if (conifer) GrowConifer();
            else GrowCrown();
            return new Tree(branches.ToArray(), clumps.ToArray(), 1);
        }

        void GrowRoots()
        {
            for (int i = 0; i < 5; i++)
            {
                int id = 20 + i;
                double a = leanDir + Tau * (i + Rnd(id, 0) * 0.6) / 5, length = r0 * Lerp(1.5, 6, spread) * Lerp(0.7, 1.2, Rnd(id, 1));
                List<P> pts = new List<P>();
                for (int k = 0; k <= 10; k++)
                {
                    double s = k / 10.0, turn = a + (Noise(s * 2, id, 0, o.seed) - 0.5) * 1.6 * s, reach = r0 * 0.6 + length * s;
                    V p = new V(Math.Cos(turn) * reach, r0 * Lerp(1, 2.4, spread) * Math.Pow(1 - s, 3) - r0 * 0.3 * s * s, Math.Sin(turn) * reach);
                    pts.Add(new P(p, r0 * Lerp(0.6, 0.28, s), 0));
                }
                branches.Add(new Branch(id, 0, pts.ToArray(), 0, 0));
            }
        }

        void GrowPalm(P end)
        {
            int count = (int) o.branches * 2;
            for (int i = 1; i <= count; i++)
            {
                int id = 100 + i;
                double e = (i - 0.5) / count, a = Rnd(1, 3) * Tau + i * 2.39996 + (Rnd(id, 0) - 0.5) * 0.4, frond = half * Lerp(0.85, 1.15, Rnd(id, 1));
                double reach = frond * Lerp(0.45, 0.95, Math.Sqrt(e));
                V to = Add(end.p, new V(Math.Cos(a) * reach, frond * Lerp(0.6, -0.65, e), Math.Sin(a) * reach), 1);
                Grow(id, 1, end.p, to, Unit(new V(Math.Cos(a), Lerp(1.6, 0.5, e), Math.Sin(a))), Math.Min(0.08, end.r * 0.4), 1, 0, 0, frond * 0.32 * leafSize);
            }
        }

        void GrowConifer()
        {
            double[] shape = Conifer(o.type);
            int layers = Math.Max(3, Round((o.height - floorOfCrown) / shape[1] * Lerp(0.7, 1.3, o.fullness / 100)));
            for (int k = 0; k < layers; k++)
            {
                for (int j = 0; j < o.branches; j++)
                {
                    int id = 100 + k * 20 + j;
                    double u = Clamp((k + (Rnd(id, 0) - 0.5) * 0.5) / (layers - 1), 0, 1), y = Lerp(floorOfCrown, top * 0.98, u);
                    double a = Rnd(1, 3) * Tau + k * 2.39996 + Tau * (j + (Rnd(id, 1) - 0.5) * 0.5) / o.branches;
                    V start = TrunkAt(y / top);
                    double reach = Math.Max(0.2, half * Crown(o.crown, u) * Lerp(0.75, 1.1, Rnd(id, 2)));
                    V to = new V(start.x + Math.Cos(a) * reach, Math.Max(0.15, y + reach * (shape[0] + 0.3 * (u - 0.5))), start.z + Math.Sin(a) * reach);
                    Grow(id, 1, start, to, Unit(new V(Math.Cos(a), 0.15, Math.Sin(a))), Math.Min(TrunkR(y / top) * 0.4, 0.02 + reach * 0.015), u, 0, 0, (0.25 + reach * shape[2]) * leafSize);
                }
            }
        }

        void GrowCrown()
        {
            for (int i = 1; i <= o.branches; i++)
            {
                int id = 100 + i;
                double u = Lerp(0.1, 0.85, Mod(Rnd(1, 2) + i * 0.5698, 1)), a = Tau * Mod(Rnd(1, 3) + i * 0.7549, 1);
                V to = Edge(u, a);
                double run = Len(new V(to.x, 0, to.z)), y = Clamp(to.y - run * Lerp(0.4, 0.9, Rnd(id, 0)), floorOfCrown * 0.85, top * 0.9);
                V start = TrunkAt(y / top);
                V first = Unit(Add(Unit(Add(to, start, -1)), new V(Math.Cos(a), Lerp(0, 0.8, Rnd(id, 1)), Math.Sin(a)), 0.7));
                Grow(id, 1, start, to, first, TrunkR(y / top) * 0.6, u, 0, 0, 0);
            }
            double twigs = half * (o.height - floorOfCrown) / Math.Pow(puff, 2) * Lerp(0.5, 3, o.fullness / 100);
            for (int i = 1; i <= twigs; i++)
            {
                int id = 1000 + i;
                double u = Mod(Rnd(2, 2) + i * 0.5698, 1), a = Tau * Mod(Rnd(2, 3) + i * 0.7549, 1);
                if (Rnd(id, 5) > Crown(o.crown, u) + 0.5 || Rnd(id, 6) > 0.35 + u * 4) continue;
                V to = Edge(u, a);
                Start q = Nearest(to, false);
                Grow(id, 2, q.p, to, Unit(Add(q.d, Unit(Add(to, q.p, -1)), 1)), q.r * 0.6, u, q.on, q.at, 0);
            }
            double strands = o.type == "willow" ? half * 18 * Lerp(0.6, 1.4, o.fullness / 100) : 0;
            for (int i = 1; i <= strands; i++)
            {
                int id = 5000 + i;
                double u = Lerp(0.15, 0.8, Mod(Rnd(3, 2) + i * 0.5698, 1)), a = Tau * Mod(Rnd(3, 3) + i * 0.7549, 1);
                V over = Edge(u, a);
                Start q = Nearest(over, true);
                V to = new V(over.x + Math.Cos(a) * 0.4, Math.Max(0.3, over.y * Lerp(0.12, 0.55, Rnd(id, 0))), over.z + Math.Sin(a) * 0.4);
                V first = Unit(Add(Add(over, q.p, -1), new V(Math.Cos(a) * 0.5, 0.6, Math.Sin(a) * 0.5), 1));
                Grow(id, 2, q.p, to, first, Math.Min(q.r * 0.5, 0.03), u, q.on, q.at, 0.6 * leafSize);
            }
        }

        // The nearest start. Twigs prefer one low enough to grow upward from, and willow strands only use main branches.
        Start Nearest(V to, bool strand)
        {
            Start[] list = starts.ToArray();
            int best = 0;
            double lowest = 1e30;
            for (int i = 0; i < list.Length; i++)
            {
                if (strand && list[i].on == 0) continue;
                double far = Len(Add(to, list[i].p, -1)), cost = strand ? far : far + Math.Max(0.0, list[i].p.y - to.y + far * 0.4);
                if (cost >= lowest) continue;
                lowest = cost;
                best = i;
            }
            return list[best];
        }
    }

    // ---- ageing and cutting

    static int FindBranch(List<Branch> branches, int id)
    {
        int i = 0;
        foreach (Branch b in branches)
        {
            if (b.id == id) return i;
            i++;
        }
        return -1;
    }

    static Tree AgeTree(Tree tree, Settings o)
    {
        if (o.age == 70) return tree;
        double young = Math.Min(1.0, o.age / 70), old = Math.Max(0.0, (o.age - 70) / 30);
        P[] trunk = tree.branches[0].pts;
        double top = trunk[trunk.Length - 1].p.y;
        double size = Lerp(0.1, 1, Math.Pow(young, 1.2)) + 0.06 * old, wide = size * Lerp(0.5, 1, young) * (1 + 0.6 * old);
        List<Branch> branches = new List<Branch>();
        foreach (Branch b in tree.branches)
        {
            int parent = b.on == 0 ? -1 : FindBranch(branches, b.on);
            V first = b.pts[0].p;
            double late = Hash(o.seed, b.id, 20, 0), born = 0;
            if (b.id > 2 && b.level == 0) born = 0.15;
            else if (b.level == 1 && IsConifer(o.type)) born = -0.1;
            else if (b.level == 1) born = Lerp(0.1, 0.4, first.y / top) + late * 0.1;
            else if (b.id > 2) born = Math.Max(parent >= 0 ? branches[parent].born + 0.1 : 0.0, Lerp(0.3, 0.75, late));
            double grown = b.id <= 2 || (o.type == "palm" && b.level == 1) ? 1 : Clamp((young - born) / (1 - born), 0, 1);
            if (grown == 0 || (b.on != 0 && parent < 0)) continue;
            V start = parent >= 0 ? branches[parent].pts[b.at].p : Add(new V(0, 0, 0), first, size);
            double reach = size * Math.Sqrt(grown);
            double leafy = o.type != "palm" && Hash(o.seed, b.id, 21, 0) < old * 0.55 ? 0 : size * Lerp(1.6, 1, young) * Lerp(0.5, 1, grown);
            List<P> pts = new List<P>();
            foreach (P q in b.pts) pts.Add(new P(Add(start, Add(q.p, first, -1), reach), q.r * wide * Lerp(0.6, 1, grown), q.w * leafy));
            Branch aged = new Branch(b.id, b.level, pts.ToArray(), b.on, b.at);
            aged.born = born;
            aged.grown = grown;
            branches.Add(aged);
        }
        double least = o.style == "voxel" && young < 1 ? o.block / 100 * 0.8 : 0;
        List<Clump> clumps = new List<Clump>();
        foreach (Clump c in tree.clumps)
        {
            int i = FindBranch(branches, c.on);
            if (i < 0 || Hash(o.seed, c.on, 21, 0) < old * 0.55) continue;
            P[] along = branches[i].pts;
            clumps.Add(new Clump(c.on, along[along.Length - 1].p, Math.Max(least, c.r * size * Lerp(1.6, 1, young) * Lerp(0.5, 1, branches[i].grown))));
        }
        return new Tree(branches.ToArray(), clumps.ToArray(), Lerp(0.35, 1, young));
    }

    static P[] FirstPoints(P[] all, int count)
    {
        List<P> pts = new List<P>();
        for (int i = 0; i < count && i < all.Length; i++) pts.Add(all[i]);
        return pts.ToArray();
    }

    // The part of the trunk between two heights.
    static P[] PartOf(P[] trunk, double low, double high)
    {
        List<P> pts = new List<P>();
        for (int i = 0; i < trunk.Length; i++)
        {
            P a = trunk[i];
            if (a.p.y >= low && a.p.y <= high) pts.Add(new P(a.p, a.r, 0));
            if (i + 1 == trunk.Length) continue;
            P b = trunk[i + 1];
            for (int k = 0; k < 2; k++)
            {
                double y = k == 0 ? low : high;
                if (a.p.y >= y || b.p.y <= y) continue;
                double t = (y - a.p.y) / (b.p.y - a.p.y);
                pts.Add(new P(Add(a.p, Add(b.p, a.p, -1), t), Lerp(a.r, b.r, t), 0));
            }
        }
        return pts.ToArray();
    }

    // Turns points to lie along x, around `middle`.
    static P[] Turned(P[] all, V middle, V x, V y, V z)
    {
        List<P> pts = new List<P>();
        foreach (P q in all)
        {
            V v = Add(q.p, middle, -1);
            pts.Add(new P(new V(Dot(v, x), Dot(v, y), Dot(v, z)), q.r, 0));
        }
        return pts.ToArray();
    }

    static P[] Lowered(P[] all, double drop)
    {
        List<P> pts = new List<P>();
        foreach (P q in all) pts.Add(new P(new V(q.p.x, q.p.y - drop, q.p.z), q.r, 0));
        return pts.ToArray();
    }

    static Tree CutTree(Tree tree, Settings o)
    {
        if (o.state == "alive") return tree;
        List<Branch> branches = new List<Branch>();
        List<Clump> clumps = new List<Clump>(); // stays empty: only living trees have leaves
        if (o.state == "dead")
        {
            foreach (Branch b in tree.branches)
            {
                if (b.level == 2 && Hash(o.seed, b.id, 22, 0) > 0.6) continue;
                if (b.on != 0 && b.at >= branches[FindBranch(branches, b.on)].pts.Length) continue;
                double share = b.level == 0 ? 1 : Lerp(b.level == 1 ? 0.7 : 0.4, 1, Hash(o.seed, b.id, 23, 0));
                branches.Add(new Branch(b.id, b.level, FirstPoints(b.pts, Math.Max(2, Round(b.pts.Length * share))), b.on, b.at));
            }
            return new Tree(branches.ToArray(), clumps.ToArray(), tree.leafScale);
        }
        P[] trunk = tree.branches[0].pts;
        double top = trunk[trunk.Length - 1].p.y, cut = Math.Min(trunk[0].r * 1.9, top * 0.35);
        if (o.state.EndsWith("stump"))
        {
            Branch stump = new Branch(1, 0, PartOf(trunk, 0, cut), 0, 0);
            stump.cutEnd = true;
            branches.Add(stump);
            foreach (Branch b in tree.branches)
            {
                if (b.level == 0 && b.id != 1) branches.Add(b);
            }
            return new Tree(branches.ToArray(), clumps.ToArray(), tree.leafScale);
        }

        double end = Lerp(cut, top, 0.65);
        P[] part = PartOf(trunk, cut, end);
        V from = part[0].p, to = part[part.Length - 1].p;
        V x = Unit(Add(to, from, -1)), z = Unit(Cross(x, new V(0, 0, 1))), y = Cross(z, x), middle = Add(from, Add(to, from, -1), 0.5);
        P[] laid = Turned(part, middle, x, y, z);
        double drop = 1e30;
        foreach (P q in laid) drop = Math.Min(drop, q.p.y - q.r * 0.9);
        Branch log = new Branch(1, 0, Lowered(laid, drop), 0, 0);
        log.cutStart = true;
        log.cutEnd = true;
        branches.Add(log);
        foreach (Branch b in tree.branches)
        {
            double height = b.pts[0].p.y;
            if (b.level != 1 || height <= Lerp(cut, end, 0.1) || height >= Lerp(cut, end, 0.85)) continue;
            P[] stub = Turned(FirstPoints(b.pts, Math.Max(3, Round(b.pts.Length * 0.3))), middle, x, y, z);
            if (stub[stub.Length - 1].p.y <= stub[0].p.y) continue;
            Branch piece = new Branch(b.id, b.level, Lowered(stub, drop), b.on, b.at);
            piece.cutEnd = true;
            branches.Add(piece);
        }
        return new Tree(branches.ToArray(), clumps.ToArray(), tree.leafScale);
    }

    // Simple solid shapes along the trunk and roots (see solidShapes in tree.js).
    static List<TreeMesh> SolidShapes(Tree tree)
    {
        List<TreeMesh> shapes = new List<TreeMesh>();
        V zero = new V(0, 0, 0);
        foreach (Branch b in tree.branches)
        {
            if (b.level != 0) continue;
            int last = b.id == 1 ? b.pts.Length - 1 : 8, parts = Math.Min(last, b.id == 1 ? 6 : 2);
            for (int i = 0; i < parts; i++)
            {
                P from = b.pts[Round((double) i * last / parts)], to = b.pts[Round((double) (i + 1) * last / parts)];
                V dir = Unit(Add(to.p, from.p, -1)), u = Unit(Cross(dir, Math.Abs(dir.x) < 0.9 ? new V(1, 0, 0) : new V(0, 0, 1))), w = Cross(dir, u);
                TreeMesh shape = new TreeMesh();
                foreach (P end in new P[] { from, to })
                {
                    for (int j = 0; j < 8; j++) shape.Corner(Add(Add(end.p, u, Math.Cos(Tau * j / 8) * end.r), w, Math.Sin(Tau * j / 8) * end.r), zero, zero);
                }
                for (int j = 0; j < 8; j++)
                {
                    int j2 = (j + 1) % 8;
                    shape.index.AddRange(new int[] { j, j2, j2 + 8, j, j2 + 8, j + 8 });
                    if (j > 1) shape.index.AddRange(new int[] { 0, j, j - 1, 8, j + 7, j + 8 });
                }
                shapes.Add(shape);
            }
        }
        return shapes;
    }

    static Tree GrowAll(Settings o) { return CutTree(AgeTree(new Grower(o).Make(), o), o); }

    // A flat cut end: where it is and which way it faces.
    struct Cut
    {
        public V p, n;
        public Cut(V Place, V N) { p = Place; n = N; }
    }

    static Cut[] CutsOf(Branch b)
    {
        List<Cut> cuts = new List<Cut>();
        int last = b.pts.Length - 1;
        if (b.cutStart) cuts.Add(new Cut(b.pts[0].p, Unit(Add(b.pts[0].p, b.pts[1].p, -1))));
        if (b.cutEnd) cuts.Add(new Cut(b.pts[last].p, Unit(Add(b.pts[last].p, b.pts[last - 1].p, -1))));
        return cuts.ToArray();
    }

    static bool IsPast(V p, Cut[] cuts, double spare)
    {
        foreach (Cut cut in cuts)
        {
            if (Dot(Add(p, cut.p, -1), cut.n) > spare) return true;
        }
        return false;
    }

    // Whether a branch has leaves all along it. Only living trees have any.
    static bool IsLeafy(Branch b, Settings o)
    {
        if (o.state != "alive") return false;
        foreach (P q in b.pts)
        {
            if (q.w > 0) return true;
        }
        return false;
    }

    // ---- voxel blocks

    const int Wood = 1, Leaf = 2, Twig = 3;

    class Grid
    {
        public double size;
        public int x0, y0, z0, nx, ny, nz; // its first block, and how many blocks each way
        public int[] kind, ring, owner;
        public bool[] isTrunk;
        public float[] tone;

        public int PartAt(int c) { return kind[c] == Leaf ? 2 : isTrunk[c] ? 0 : 1; }
        public int At(int x, int y, int z) { return x - x0 + (y - y0) * nx + (z - z0) * nx * ny; }
        public int AtPoint(V p) { return At(Floor(p.x / size), Floor(p.y / size), Floor(p.z / size)); }
        public V Middle(int x, int y, int z) { return new V((x + 0.5) * size, (y + 0.5) * size, (z + 0.5) * size); }
    }

    static float[] Nines(int count)
    {
        float[] list = new float[count];
        for (int i = 0; i < count; i++) list[i] = 9.0f;
        return list;
    }

    static double LeafyReach(double w, double size, double flat, double droop, double thick)
    {
        double wide = Math.Max(w, size * 0.7);
        return 1.2 * (Math.Max(wide, Math.Max(w * flat * thick, size * 0.7)) + droop * wide);
    }

    static Grid MakeGrid(Tree tree, Settings o)
    {
        double size = o.block / 100, rough = o.rough / 100, full = o.fullness / 100, twist = o.twist / 100;
        double[] shape = ClumpShape(o.leafShape), style = Leafy(o.type);
        double angular = shape[0], up = shape[1], down = shape[2], ragged = shape[3], flat = style[3], droop = style[4];
        double thick = 1 + (o.leafThick - 30) / 100, edge = 1 + ragged / 2, stretch = Math.Max(1.0, Math.Max(1.2 * up * thick, 1.2 * down * thick));
        double bigger = 1 + (o.leafSize - 50) / 120;

        double lowX = 0, lowZ = 0, highX = 0, highY = 0, highZ = 0;
        foreach (Branch b in tree.branches)
        {
            bool leafy = IsLeafy(b, o);
            foreach (P q in b.pts)
            {
                double pad = q.r + size * 2;
                if (leafy) pad = Math.Max(pad, LeafyReach(q.w, size, flat, droop, thick) + size);
                lowX = Math.Min(lowX, q.p.x - pad);
                lowZ = Math.Min(lowZ, q.p.z - pad);
                highX = Math.Max(highX, q.p.x + pad);
                highY = Math.Max(highY, q.p.y + pad);
                highZ = Math.Max(highZ, q.p.z + pad);
            }
        }
        foreach (Clump c in tree.clumps)
        {
            double pad = c.r * bigger * edge * stretch + size;
            lowX = Math.Min(lowX, c.p.x - pad);
            lowZ = Math.Min(lowZ, c.p.z - pad);
            highX = Math.Max(highX, c.p.x + pad);
            highY = Math.Max(highY, c.p.y + pad);
            highZ = Math.Max(highZ, c.p.z + pad);
        }
        Grid g = new Grid();
        g.size = size;
        g.x0 = Floor(lowX / size) - 1;
        g.y0 = -1;
        g.z0 = Floor(lowZ / size) - 1;
        g.nx = Floor(highX / size) + 2 - g.x0;
        g.ny = Floor(highY / size) + 2 - g.y0;
        g.nz = Floor(highZ / size) + 2 - g.z0;
        int cells = g.nx * g.ny * g.nz;
        g.kind = new int[cells];
        g.ring = new int[cells];
        g.owner = new int[cells];
        g.isTrunk = new bool[cells];
        g.tone = new float[cells];
        float[] depth = Nines(cells);

        foreach (Branch branch in tree.branches)
        {
            P[] pts = branch.pts;
            Cut[] cuts = CutsOf(branch);
            double spare = Len(Add(pts[pts.Length - 1].p, pts[0].p, -1)) < size * 2 ? size / 2 : 0, along = 0;
            int columns = Math.Max(5, Round(Tau * pts[pts.Length / 2].r / size));
            for (int i = 1; i < pts.Length; i++)
            {
                P a = pts[i - 1], b = pts[i];
                V line = Add(b.p, a.p, -1), dir = Unit(line);
                double length = Len(line);
                V u = Unit(Cross(dir, branch.level != 0 ? new V(0, 1, 0) : new V(1, 0, 0))), w = Cross(dir, u);
                int type = a.r < size * 0.6 ? Twig : Wood;

                int[] cell = new int[] { Floor(a.p.x / size), Floor(a.p.y / size), Floor(a.p.z / size) };
                int n = (int) Math.Ceiling(length / size * 4);
                for (int k = 0; k <= n; k++)
                {
                    V q = Add(a.p, line, (double) k / n);
                    for (int axis = 0; axis < 3; axis++)
                    {
                        cell[axis] = Floor((axis == 0 ? q.x : axis == 1 ? q.y : q.z) / size);
                        if (cell[1] < 0) continue;
                        int c = g.At(cell[0], cell[1], cell[2]);
                        if (g.kind[c] != 0 || IsPast(g.Middle(cell[0], cell[1], cell[2]), cuts, spare)) continue;
                        g.kind[c] = type;
                        g.tone[c] = 0.5f;
                        depth[c] = 1.0f;
                        if (branch.level == 0) g.isTrunk[c] = true;
                    }
                }

                double pad = Math.Max(a.r, b.r) + size;
                for (int z = Floor((Math.Min(a.p.z, b.p.z) - pad) / size); z <= Floor((Math.Max(a.p.z, b.p.z) + pad) / size); z++)
                for (int y = Math.Max(0, Floor((Math.Min(a.p.y, b.p.y) - pad) / size)); y <= Floor((Math.Max(a.p.y, b.p.y) + pad) / size); y++)
                for (int x = Floor((Math.Min(a.p.x, b.p.x) - pad) / size); x <= Floor((Math.Max(a.p.x, b.p.x) + pad) / size); x++)
                {
                    V p = g.Middle(x, y, z), v = Add(p, a.p, -1);
                    double t = Clamp(Dot(v, line) / (length * length), 0, 1);
                    V off = Add(v, line, -t);
                    double d = Len(off), r = Lerp(a.r, b.r, t), s = along + length * t;
                    if (d > r + 0.4 * rough * size || IsPast(p, cuts, spare)) continue;
                    double turn = Math.Atan2(Dot(off, w), Dot(off, u)) / Tau + 1 + s * twist * 0.12;
                    int column = Floor(turn * columns) % columns, c = g.At(x, y, z);
                    double bark = Hash(o.seed, branch.id, column, Floor(s / 1.3 + Hash(o.seed, branch.id, column, -1) * 4));
                    if (d < r + (bark - 0.5) * rough * size * 0.8 && d / r < depth[c])
                    {
                        if (g.kind[c] != Wood) g.kind[c] = type;
                        g.tone[c] = (float) bark;
                        depth[c] = (float) (d / r);
                        if (branch.level == 0) g.isTrunk[c] = true;
                    }
                    if (g.kind[c] != 0 && d < r - size * 0.5 && IsPast(p, cuts, -size)) g.ring[c] = 1 + Floor(d / size) % 2;
                }
                along += length;
            }
        }

        double biggest = 0;
        foreach (Clump c in tree.clumps) biggest = Math.Max(biggest, c.r * bigger);
        float[] near = Nines(cells), second = Nines(cells);
        for (int i = 0; i < tree.clumps.Length; i++)
        {
            V m = tree.clumps[i].p;
            double cr = tree.clumps[i].r * bigger, big = cr / biggest, pad = cr * edge * stretch;
            double above = Lerp(1.2, 0.8, big) * up * thick, below = Lerp(1.2, 0.5, big) * down * thick;
            for (int z = Floor((m.z - pad) / size); z <= Floor((m.z + pad) / size); z++)
            for (int y = Math.Max(0, Floor((m.y - pad) / size)); y <= Floor((m.y + pad) / size); y++)
            for (int x = Floor((m.x - pad) / size); x <= Floor((m.x + pad) / size); x++)
            {
                V p = g.Middle(x, y, z), v = Add(p, m, -1);
                double vy = v.y / (v.y > 0 ? above : below);
                double plain = Lerp(Len(new V(v.x, vy, v.z)), (Math.Abs(v.x) + Math.Abs(vy) + Math.Abs(v.z)) * 0.85, angular) / cr;
                if (plain > edge) continue;
                double d = plain + (Noise(p.x * 1.6, p.y * 1.6, p.z * 1.6, o.seed) - 0.5) * ragged;
                int c = g.At(x, y, z);
                if (d < near[c])
                {
                    second[c] = near[c];
                    near[c] = (float) d;
                    g.owner[c] = i;
                }
                else if (d < second[c]) second[c] = (float) d;
            }
        }
        for (int c = 0; c < cells; c++)
        {
            if (g.kind[c] == Wood || near[c] >= 1) continue;
            double r = tree.clumps[g.owner[c]].r * bigger, groove = r < size * 3 ? 0 : Math.Min(0.2, size / r * Lerp(1.2, 0.5, full));
            if (near[c] < 0.6 || (double) second[c] - (double) near[c] > groove) g.kind[c] = Leaf;
        }

        foreach (Branch branch in tree.branches)
        {
            if (!IsLeafy(branch, o)) continue;
            P[] pts = branch.pts;
            for (int i = 1; i < pts.Length; i++)
            {
                P a = pts[i - 1], b = pts[i];
                if (a.w == 0 && b.w == 0) continue;
                V line = Add(b.p, a.p, -1);
                double length = Len(line), pad = LeafyReach(Math.Max(a.w, b.w), size, flat, droop, thick);
                for (int z = Floor((Math.Min(a.p.z, b.p.z) - pad) / size); z <= Floor((Math.Max(a.p.z, b.p.z) + pad) / size); z++)
                for (int y = Math.Max(0, Floor((Math.Min(a.p.y, b.p.y) - pad) / size)); y <= Floor((Math.Max(a.p.y, b.p.y) + pad) / size); y++)
                for (int x = Floor((Math.Min(a.p.x, b.p.x) - pad) / size); x <= Floor((Math.Max(a.p.x, b.p.x) + pad) / size); x++)
                {
                    int c = g.At(x, y, z);
                    if (g.kind[c] == Wood) continue;
                    V v = Add(g.Middle(x, y, z), a.p, -1);
                    double t = Clamp(Dot(v, line) / (length * length), 0, 1), w = Lerp(a.w, b.w, t);
                    V off = Add(v, line, -t);
                    double across = Math.Sqrt(off.x * off.x + off.z * off.z), dx = across / Math.Max(w, size * 0.7);
                    double dy = (off.y + across * droop) / Math.Max(w * flat * thick, size * 0.7);
                    double rag = Hash(x, y, z, (int) (o.seed + 1L)) - 0.5;
                    if (Math.Sqrt(dx * dx + dy * dy) + rag * 0.4 >= 1) continue;
                    g.kind[c] = Leaf;
                    g.owner[c] = branch.id;
                }
            }
            int last = g.AtPoint(pts[pts.Length - 1].p);
            if (g.kind[last] == Wood) continue;
            g.kind[last] = Leaf;
            g.owner[last] = branch.id;
        }

        if (o.age < 70)
        {
            for (int i = 0; i < tree.clumps.Length; i++)
            {
                int c = g.AtPoint(tree.clumps[i].p);
                if (g.kind[c] == Wood) continue;
                g.kind[c] = Leaf;
                g.owner[c] = i;
            }
        }

        // Remove anything that isn't joined to the trunk. `todo` has room for every block, as each is added only once.
        int[] joined = new int[cells], todo = new int[cells], moves = new int[] { 1, -1, g.nx, -g.nx, g.nx * g.ny, -g.nx * g.ny };
        P[] trunk = tree.branches[0].pts;
        int count = 1;
        todo[0] = g.AtPoint(trunk[trunk.Length / 2].p);
        joined[todo[0]] = 1;
        while (count > 0)
        {
            count--;
            int c = todo[count];
            for (int k = 0; k < 6; k++)
            {
                int next = c + moves[k];
                if (g.kind[next] == 0 || joined[next] == 1) continue;
                joined[next] = 1;
                todo[count] = next;
                count++;
            }
        }
        for (int c = 0; c < cells; c++)
        {
            if (joined[c] == 0) g.kind[c] = 0;
        }
        return g;
    }

    // ---- colours (linear RGB)

    static V Hex(string hex)
    {
        return new V(Convert.ToInt32(hex.Substring(1, 2), 16), Convert.ToInt32(hex.Substring(3, 2), 16), Convert.ToInt32(hex.Substring(5, 2), 16));
    }
    static V Blend(V a, V b, double t) { return new V(Round(Lerp(a.x, b.x, t)), Round(Lerp(a.y, b.y, t)), Round(Lerp(a.z, b.z, t))); }

    static double Channel(double m, double h, double s, double v)
    {
        double q = Mod(m + h * 6 + 6, 6);
        return Math.Pow(v - v * s * Clamp(Math.Min(q, 4 - q), 0, 1), 2.2);
    }

    static V[] Ramp(V rgb, int n, double darkest, double lightest, double shift)
    {
        double r = rgb.x / 255, g = rgb.y / 255, b = rgb.z / 255;
        double most = Math.Max(r, Math.Max(g, b)), range = most - Math.Min(r, Math.Min(g, b)), sat = most == 0 ? 0 : range / most;
        double hue = range == 0 ? 0 : Mod((most == r ? (g - b) / range : most == g ? 2 + (b - r) / range : 4 + (r - g) / range) / 6 + 1, 1);
        List<V> shades = new List<V>();
        for (int i = 0; i < n; i++)
        {
            double t = (double) i / (n - 1), k = t * 2 - 1, gap = Mod((k < 0 ? 0.62 : 0.16) - hue + 1.5, 1) - 0.5;
            double h = hue + Clamp(gap, -shift, shift) * Math.Abs(k), s = Clamp(sat * Lerp(1.12, 0.82, t), 0, 1);
            double v = Clamp(most * (k < 0 ? Lerp(1, darkest, -k) : Lerp(1, lightest, k)), 0, 1);
            shades.Add(new V(Channel(5, h, s, v), Channel(3, h, s, v), Channel(1, h, s, v)));
        }
        return shades.ToArray();
    }

    static V[] Barks(Settings o) { return Ramp(o.state.StartsWith("dead") ? Blend(Hex(o.bark), Hex("#948f88"), 0.6) : Hex(o.bark), 7, 0.5, 1.4, 0.015); }
    static V[] Leaves(Settings o) { return Ramp(Hex(o.leaf), 9, 0.4, 1.55, 0.06); }
    static V[] Rings(Settings o) { return Ramp(Blend(Hex(o.bark), Hex("#e6c48f"), 0.7), 3, 0.75, 1.1, 0); }
    static V PickColor(V[] list, double light) { return list[Floor(Clamp(light, 0, 0.999) * list.Length)]; }

    // ---- meshes: metres, y up, right-handed, with corners anticlockwise seen from outside

    public class TreeMesh
    {
        public List<float> positions = new List<float>(), normals = new List<float>(), colors = new List<float>(); // three numbers per corner
        public List<int> index = new List<int>();
        public List<int> parts = new List<int>(); // each triangle's part: 0 trunk, 1 branches or 2 leaves

        public void Corner(V p, V n, V color)
        {
            positions.Add((float) p.x);
            positions.Add((float) p.y);
            positions.Add((float) p.z);
            normals.Add((float) n.x);
            normals.Add((float) n.y);
            normals.Add((float) n.z);
            colors.Add((float) color.x);
            colors.Add((float) color.y);
            colors.Add((float) color.z);
        }
    }

    // Makes the mesh for one tree. It doesn't use any engine code, so it's safe to run on another thread.
    public static TreeMesh MakeMesh(Settings o) { return Build(GrowAll(o), o, false); }

    static TreeMesh Build(Tree tree, Settings o, bool fullWood)
    {
        if (o.style == "low-poly") return new Poly(tree, o).Make();
        return VoxelMesh(MakeGrid(tree, o), o, fullWood);
    }

    // A tree's separate parts, which can be empty, and simple shapes to make its trunk and roots solid.
    public class TreeParts
    {
        public TreeMesh trunk = new TreeMesh(), branches = new TreeMesh(), leaves = new TreeMesh();
        public List<TreeMesh> collision; // each one is made to be used as a convex shape
    }

    // Makes the same tree as separate parts (see makeParts in tree.js). Like MakeMesh, it's safe to run on another thread.
    public static TreeParts MakeParts(Settings o)
    {
        Tree tree = GrowAll(o);
        TreeMesh whole = Build(tree, o, true);
        TreeParts made = new TreeParts();
        made.collision = SolidShapes(tree);
        TreeMesh[] list = new TreeMesh[] { made.trunk, made.branches, made.leaves };
        int[] moved = new int[whole.positions.Count / 3]; // each corner's new place, plus 1
        for (int i = 0; i < whole.index.Count; i++)
        {
            TreeMesh part = list[whole.parts[i / 3]];
            int corner = whole.index[i];
            if (moved[corner] == 0)
            {
                part.positions.AddRange(whole.positions.GetRange(corner * 3, 3));
                part.normals.AddRange(whole.normals.GetRange(corner * 3, 3));
                part.colors.AddRange(whole.colors.GetRange(corner * 3, 3));
                moved[corner] = part.positions.Count / 3;
            }
            part.index.Add(moved[corner] - 1);
        }
        return made;
    }

    // With fullWood, the trunk also has faces under branches and leaves, and branches have them under leaves.
    static TreeMesh VoxelMesh(Grid g, Settings o, bool fullWood)
    {
        double rough = o.rough / 100, total = 0;
        int reach = Math.Max(2, Round(1.25 / g.size));
        int[] moves = new int[] { 1, -1, g.nx, -g.nx, g.nx * g.ny, -g.nx * g.ny }, rays = new int[78];
        double[] weights = new double[26];
        int count = 0;
        for (int x = -1; x <= 1; x++)
        for (int y = -1; y <= 1; y++)
        for (int z = -1; z <= 1; z++)
        {
            if (x == 0 && y == 0 && z == 0) continue;
            rays[count * 3] = x;
            rays[count * 3 + 1] = y;
            rays[count * 3 + 2] = z;
            weights[count] = 1 + 0.9 * y / Len(new V(x, y, z));
            total += weights[count];
            count++;
        }
        V[] barks = Barks(o), leaves = Leaves(o), rings = Rings(o);
        TreeMesh mesh = new TreeMesh();
        int corners = 0;
        for (int z = g.z0 + 1; z < g.z0 + g.nz - 1; z++)
        for (int y = 0; y < g.y0 + g.ny - 1; y++)
        for (int x = g.x0 + 1; x < g.x0 + g.nx - 1; x++)
        {
            int c = g.At(x, y, z), shown = 0;
            if (g.kind[c] == 0) continue;
            int part = g.PartAt(c);
            for (int k = 0; k < 6; k++)
            {
                int next = c + moves[k];
                if (g.kind[next] == 0 || (fullWood && part < g.PartAt(next))) shown++;
            }
            if (shown == 0) continue;
            double open = 0; // how much open sky the block sees
            for (int i = 0; i < 26; i++)
            {
                int gap = reach;
                for (int k = 1; k <= reach; k++)
                {
                    int rx = x + rays[i * 3] * k - g.x0, ry = y + rays[i * 3 + 1] * k - g.y0, rz = z + rays[i * 3 + 2] * k - g.z0;
                    if (rx < 0 || ry < 0 || rz < 0 || rx >= g.nx || ry >= g.ny || rz >= g.nz) break;
                    if (g.kind[rx + ry * g.nx + rz * g.nx * g.ny] == 0) continue;
                    gap = k - 1;
                    break;
                }
                open += weights[i] * gap / reach;
            }
            open /= total;
            double speck = Hash(x, y, z, o.seed) - 0.5;
            V color;
            if (g.ring[c] != 0) color = PickColor(rings, (g.ring[c] == 1 ? 0.8 : 0.45) + speck * 0.2);
            else if (g.kind[c] == Leaf) color = PickColor(leaves, 0.1 + open * 1.05 + (Hash(o.seed, g.owner[c], 7, 7) - 0.5) * 0.14 + speck * 0.14);
            else color = PickColor(barks, 0.32 + open * 0.4 + (g.tone[c] - 0.5) * Lerp(0.1, 0.65, rough) + speck * Lerp(0.03, 0.12, rough));
            for (int k = 0; k < 6; k++)
            {
                int next = c + moves[k];
                if (g.kind[next] != 0 && !(fullWood && part < g.PartAt(next))) continue;
                mesh.parts.Add(part);
                mesh.parts.Add(part);
                int axis = k / 2, side = k % 2 == 0 ? 1 : 0; // side is 1 for the faces towards +x, +y and +z
                V n = new V(axis == 0 ? side * 2 - 1 : 0, axis == 1 ? side * 2 - 1 : 0, axis == 2 ? side * 2 - 1 : 0);
                for (int q = 0; q < 4; q++)
                {
                    int turn = side == 1 ? 3 - q : q;
                    int[] corner = new int[] { x, y, z };
                    corner[axis] += side;
                    if (turn == 1 || turn == 2) corner[(axis + 2) % 3]++;
                    if (turn >= 2) corner[(axis + 1) % 3]++;
                    mesh.Corner(new V(corner[0] * g.size, corner[1] * g.size, corner[2] * g.size), n, color);
                }
                mesh.index.Add(corners);
                mesh.index.Add(corners + 1);
                mesh.index.Add(corners + 2);
                mesh.index.Add(corners);
                mesh.index.Add(corners + 2);
                mesh.index.Add(corners + 3);
                corners += 4;
            }
        }
        return mesh;
    }

    static V Facing(V a, V b, V c) { return Unit(Cross(Add(b, a, -1), Add(c, a, -1))); }
    static double Tallness(double y) { return y > 0 ? 0.85 : 0.6; }
    static double Depth(V p, Clump clump)
    {
        V v = Add(p, clump.p, -1);
        return Len(new V(v.x, v.y / Tallness(v.y), v.z)) / clump.r;
    }
    static bool InsideAny(V p, List<Clump> clumps, double limit)
    {
        foreach (Clump c in clumps)
        {
            if (Depth(p, c) < limit) return true;
        }
        return false;
    }

    // One side of each leaf shape: across, along, across, along...
    static double[] LeafSide(string shape)
    {
        if (shape == "pointed") return new double[] { 0.3, 0.4 };
        if (shape == "long") return new double[] { 0.14, 0.42 };
        if (shape == "heart") return new double[] { 0.28, -0.14, 0.5, 0.2 };
        if (shape == "maple") return new double[] { 0.46, 0.08, 0.26, 0.32, 0.6, 0.6, 0.2, 0.64 };
        if (shape == "needles") return new double[] { 0.1, 0.4 };
        return new double[] { 0.38, 0.22, 0.38, 0.76 }; // round
    }

    // A place part of the way along a leafy branch.
    struct Spot
    {
        public V p, dir, side, up;
        public double w;
        public Spot(V Place, double W, V Dir, V Side, V Up) { p = Place; w = W; dir = Dir; side = Side; up = Up; }
    }

    class Poly
    {
        Settings o;
        Tree tree;
        TreeMesh mesh = new TreeMesh();
        V[] barks, leaves, rings, outline, ball;
        double rough, full, twist, low, high, shift;
        int corners, part; // part is the one being drawn

        public Poly(Tree From, Settings Look)
        {
            tree = From;
            o = Look;
            barks = Barks(o);
            leaves = Leaves(o);
            rings = Rings(o);
            rough = o.rough / 100;
            full = o.fullness / 100;
            twist = o.twist / 100;
            double[] half = LeafSide(o.leafShape);
            List<V> shades = new List<V>(); // the leaf's outline: x across, y along
            shades.Add(new V(0, 0, 0));
            for (int i = 0; i < half.Length; i += 2) shades.Add(new V(half[i], half[i + 1], 0));
            shades.Add(new V(0, 1, 0));
            for (int i = half.Length - 2; i >= 0; i -= 2) shades.Add(new V(-half[i], half[i + 1], 0));
            outline = shades.ToArray();
            ball = MakeBall();
        }

        // tree.js's BALL: 80 triangles, with three directions from the middle for each.
        static V[] MakeBall()
        {
            double g = (1 + Math.Sqrt(5)) / 2;
            double[] at = new double[] { -1, g, 0, 1, g, 0, -1, -g, 0, 1, -g, 0, 0, -1, g, 0, 1, g, 0, -1, -g, 0, 1, -g, g, 0, -1, g, 0, 1, -g, 0, -1, -g, 0, 1 };
            int[] faces = new int[] { 0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
                3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1 };
            List<V> shades = new List<V>();
            for (int i = 0; i < faces.Length; i += 3)
            {
                int f = faces[i] * 3, s = faces[i + 1] * 3, t = faces[i + 2] * 3;
                V a = Unit(new V(at[f], at[f + 1], at[f + 2])), b = Unit(new V(at[s], at[s + 1], at[s + 2])), c = Unit(new V(at[t], at[t + 1], at[t + 2]));
                V ab = Unit(Add(a, b, 1)), bc = Unit(Add(b, c, 1)), ca = Unit(Add(c, a, 1));
                V[] four = new V[] { a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca };
                foreach (V v in four) shades.Add(v);
            }
            return shades.ToArray();
        }

        double Rnd(int a, int b, int c) { return Hash(o.seed, a, b, c); }

        void Face(V a, V b, V c, V color)
        {
            V n = Facing(a, b, c);
            mesh.parts.Add(part);
            mesh.Corner(a, n, color);
            mesh.Corner(b, n, color);
            mesh.Corner(c, n, color);
            for (int k = 0; k < 3; k++) mesh.index.Add(corners + k);
            corners += 3;
        }

        void Band(V middle, V a, V b, double inner, double outer, double light)
        {
            V color = PickColor(rings, light);
            Face(Add(middle, a, inner), Add(middle, a, outer), Add(middle, b, outer), color);
            Face(Add(middle, a, inner), Add(middle, b, outer), Add(middle, b, inner), color);
        }

        void CutFace(V middle, V[] edge, bool backwards)
        {
            int n = edge.Length;
            for (int j = 0; j < n; j++)
            {
                V a = Add(edge[backwards ? n - 1 - j : j], middle, -1), b = Add(edge[backwards ? (n * 2 - 2 - j) % n : (j + 1) % n], middle, -1);
                Face(middle, Add(middle, a, 0.35), Add(middle, b, 0.35), PickColor(rings, 0.9));
                Band(middle, a, b, 0.35, 0.7, 0.1);
                Band(middle, a, b, 0.7, 1, 0.5);
            }
        }

        public TreeMesh Make()
        {
            foreach (Branch b in tree.branches) DrawWood(b);
            part = 2;
            low = 1e30;
            high = -1e30;
            foreach (Clump c in tree.clumps)
            {
                low = Math.Min(low, c.p.y);
                high = Math.Max(high, c.p.y);
            }
            for (int i = 0; i < tree.clumps.Length; i++) DrawClump(i);
            foreach (Branch b in tree.branches)
            {
                if (IsLeafy(b, o)) DrawLeafy(b);
            }
            return mesh;
        }

        void DrawWood(Branch b)
        {
            P[] pts = b.pts;
            part = b.level == 0 ? 0 : 1;
            V[] skin = o.type == "willow" && b.id > 5000 && o.state == "alive" ? leaves : barks; // living willow strands are green
            int last = pts.Length - 1;
            bool root = b.level == 0 && b.id != 1;
            int sides = b.id == 1 ? 9 : b.level == 2 ? 4 : 6, parts = Math.Min(last, b.id == 1 ? 9 : root ? 8 : b.level == 2 ? 3 : 5);
            V u = new V(0, 0, 0), before = new V(0, 0, 0);
            V[] ring = new V[] { u };
            double along = 0;
            for (int i = 0; i <= parts; i++)
            {
                int k = Round((double) i * last / parts);
                V p = pts[k].p, dir = Unit(Add(pts[Math.Min(k + 1, last)].p, pts[Math.Max(k - 1, 0)].p, -1));
                double r = pts[k].r * (root && i == 0 ? 0.4 : 1);
                u = i > 0 ? Unit(Add(u, dir, -Dot(u, dir))) : Unit(Cross(dir, Math.Abs(dir.x) < 0.9 ? new V(1, 0, 0) : new V(0, 0, 1)));
                V w = Cross(dir, u);
                if (i > 0) along += Len(Add(p, before, -1));
                List<V> shades = new List<V>();
                for (int j = 0; j < sides; j++)
                {
                    double turn = Tau * ((double) j / sides + along * twist * 0.12);
                    double bumps = (Rnd(b.id, j, 50) - 0.5) * 0.4 + (Rnd(b.id, j, 60 + i) - 0.5) * 0.25;
                    double reach = Math.Max(r, 0.03) * (1 + bumps * rough);
                    shades.Add(Add(Add(p, u, Math.Cos(turn) * reach), w, Math.Sin(turn) * reach));
                }
                V[] next = shades.ToArray();
                for (int j = 0; j < sides; j++)
                {
                    int j2 = (j + 1) % sides;
                    if (i > 0)
                    {
                        double bark = Rnd(b.id, j, 80 + i / 2), light = 0.5 + 0.15 * Facing(ring[j], ring[j2], next[j2]).y + (bark - 0.5) * Lerp(0.1, 0.65, rough);
                        Face(ring[j], ring[j2], next[j2], PickColor(skin, light));
                        Face(ring[j], next[j2], next[j], PickColor(skin, light));
                    }
                    if (i == parts && !b.cutEnd) Face(next[j], next[j2], Add(p, dir, r), PickColor(skin, 0.5));
                    if (root && i == 0) Face(next[j2], next[j], Add(p, dir, -r), PickColor(barks, 0.5));
                }
                if (i == parts && b.cutEnd) CutFace(p, next, false);
                if (i == 0 && b.cutStart) CutFace(p, next, true);
                ring = next;
                before = p;
            }
        }

        void DrawLeaf(V stem, V ahead, V side, V top, double length, double light)
        {
            V middle = Add(stem, ahead, 0.45 * length);
            double bulge = length * 0.25 * o.leafThick / 100;
            V above = Add(middle, top, bulge), below = Add(middle, top, -bulge);
            V topColor = PickColor(leaves, light), underColor = PickColor(leaves, light - 0.06);
            for (int k = 0; k < outline.Length; k++)
            {
                V a = outline[k], b = outline[(k + 1) % outline.Length];
                V q = Add(Add(stem, side, a.x * length), ahead, a.y * length), q2 = Add(Add(stem, side, b.x * length), ahead, b.y * length);
                Face(q, q2, above, topColor);
                Face(q2, q, below, underColor);
            }
        }

        V Surface(Clump clump, V d)
        {
            V q = Add(clump.p, d, clump.r);
            double r = clump.r * (1 + (Noise(q.x * 1.6, q.y * 1.6, q.z * 1.6, o.seed) - 0.5) * 0.4);
            return Add(clump.p, new V(d.x, d.y * Tallness(d.y), d.z), r);
        }

        double ClumpLight(V p, V n, List<Clump> clumps)
        {
            double gap = 2;
            foreach (Clump c in clumps) gap = Math.Min(gap, Depth(p, c));
            return 0.08 + 0.21 * (n.y + 1) + 0.18 * (p.y - low) / (high == low ? 1 : high - low) + 0.25 * Clamp(gap - 0.9, 0, 1) + shift;
        }

        void DrawClump(int i)
        {
            Clump clump = tree.clumps[i];
            List<Clump> clumps = new List<Clump>(); // the ones near it
            for (int j = 0; j < tree.clumps.Length; j++)
            {
                Clump other = tree.clumps[j];
                if (j != i && Len(Add(clump.p, other.p, -1)) < (clump.r + other.r) * 1.2) clumps.Add(other);
            }
            double turn = Rnd(i, 0, 100) * Tau, cos = Math.Cos(turn), sin = Math.Sin(turn);
            shift = (Rnd(i, 1, 100) - 0.5) * 0.14;
            for (int j = 0; j < 80; j++)
            {
                V d = ball[j * 3], e = ball[j * 3 + 1], f = ball[j * 3 + 2];
                V a = Surface(clump, new V(d.x * cos - d.z * sin, d.y, d.x * sin + d.z * cos));
                V b = Surface(clump, new V(e.x * cos - e.z * sin, e.y, e.x * sin + e.z * cos));
                V c = Surface(clump, new V(f.x * cos - f.z * sin, f.y, f.x * sin + f.z * cos));
                if (InsideAny(a, clumps, 0.85) && InsideAny(b, clumps, 0.85) && InsideAny(c, clumps, 0.85)) continue;
                V middle = Add(Add(a, Add(b, a, -1), 1 / 3.0), Add(c, a, -1), 1 / 3.0);
                Face(a, b, c, PickColor(leaves, ClumpLight(middle, Facing(a, b, c), clumps) - 0.12 + (Rnd(i, j, 110) - 0.5) * 0.08));
            }

            double area = 0;
            for (int k = 0; k < outline.Length; k++)
            {
                V a = outline[k], b = outline[(k + 1) % outline.Length];
                area += (a.x * b.y - b.x * a.y) / 2;
            }
            double cover = Lerp(0.5, 1.2, full) * Math.Sqrt(0.55 / area), size = o.leafSize / 100 * tree.leafScale;
            int count = Round(Tau * 2 * clump.r * clump.r / (size * size) * cover);
            for (int j = 0; j < count; j++)
            {
                double y = 1 - 2 * (j + 0.5) / count, a = turn + j * 2.39996, flat = Math.Sqrt(1 - y * y);
                V d = new V(Math.Cos(a) * flat, y, Math.Sin(a) * flat), p = Surface(clump, d);
                if (InsideAny(p, clumps, 1)) continue;
                V n = Unit(new V(d.x, d.y / Tallness(d.y), d.z));
                V hang = new V((Rnd(i, j, 120) - 0.5) * 1.6, -1, (Rnd(i, j, 121) - 0.5) * 1.6), slope = Unit(Add(hang, n, -Dot(hang, n)));
                double lift = Lerp(0.1, 0.5, Rnd(i, j, 122)) * (1 - 0.6 * Math.Max(0.0, n.y));
                V ahead = Add(Add(new V(0, 0, 0), slope, Math.Cos(lift)), n, Math.Sin(lift)), side = Unit(Cross(ahead, n)), top = Cross(side, ahead);
                double length = size * Lerp(0.8, 1.2, Rnd(i, j, 123));
                V stem = Add(Add(p, n, 0.12 * length), ahead, -0.3 * length);
                DrawLeaf(stem, ahead, side, top, length, ClumpLight(p, top, clumps) + 0.05 + (Rnd(i, j, 124) - 0.5) * 0.16);
            }
        }

        Spot SpotAt(P[] pts, double s, bool round)
        {
            int last = pts.Length - 1, k = Math.Min(last - 1, Floor(s * last));
            double t = s * last - k;
            V line = Add(pts[k + 1].p, pts[k].p, -1), dir = Unit(line);
            V side = Unit(Cross(dir, !round ? new V(0, 1, 0) : Math.Abs(dir.x) < 0.9 ? new V(1, 0, 0) : new V(0, 0, 1)));
            return new Spot(Add(pts[k].p, line, t), Lerp(pts[k].w, pts[k + 1].w, t), dir, side, Cross(side, dir));
        }

        double LeafyLight(V p, V n, double s)
        {
            P[] trunk = tree.branches[0].pts;
            return 0.1 + 0.17 * (n.y + 1) + 0.15 * p.y / trunk[trunk.Length - 1].p.y + 0.2 * s + shift;
        }

        void Pad(V a, V b, V c, V d, V at, double s, double darker)
        {
            V color = PickColor(leaves, LeafyLight(at, Facing(a, b, c), s) - darker);
            Face(a, b, c, color);
            Face(a, c, d, color);
        }

        void DrawLeafy(Branch b)
        {
            double[] style = Leafy(o.type);
            P[] pts = b.pts;
            bool round = style[6] == 1 || b.id == 2;
            double length = 0;
            for (int k = 1; k < pts.Length; k++) length += Len(Add(pts[k].p, pts[k - 1].p, -1));
            shift = (Rnd(b.id, 1, 100) - 0.5) * 0.14;

            if (IsConifer(o.type) && !round)
            {
                V middle = new V(0, 0, 0), left = middle, right = middle; // the last part's
                for (int i = 0; i <= 5; i++)
                {
                    double s = i / 5.0;
                    Spot at = SpotAt(pts, s, round);
                    V newMiddle = Add(at.p, at.up, 0.06);
                    V newLeft = Add(Add(at.p, at.side, -1 * at.w * 0.85), at.up, -at.w * 0.3), newRight = Add(Add(at.p, at.side, at.w * 0.85), at.up, -at.w * 0.3);
                    if (i > 0)
                    {
                        Pad(middle, right, newRight, newMiddle, at.p, s, 0.12);
                        Pad(left, middle, newMiddle, newLeft, at.p, s, 0.12);
                        Pad(newMiddle, newRight, right, middle, at.p, s, -0.05);
                        Pad(newLeft, newMiddle, middle, left, at.p, s, -0.05);
                    }
                    middle = newMiddle;
                    left = newLeft;
                    right = newRight;
                }
            }

            int count = Math.Max(b.id == 2 ? 16 : 3, Round(length / (o.leafSize / 100 * tree.leafScale * style[5] * Lerp(1.3, 0.7, full)))), sides = round ? 1 : 2;
            for (int j = 0; j < count * sides; j++)
            {
                double s = (j / sides + 0.5) / count;
                Spot at = SpotAt(pts, s, round);
                if (at.w < 0.01) continue;
                double a = round ? j * 2.39996 : j % 2 * Math.PI;
                V outward = Add(Add(new V(0, 0, 0), at.side, Math.Cos(a)), at.up, Math.Sin(a));
                V ahead = Add(Add(new V(0, 0, 0), outward, style[0]), at.dir, style[1] * Lerp(0.8, 1.2, Rnd(b.id, j, 120)));
                ahead = Unit(Add(ahead, new V(0, -1, 0), style[2] + (Rnd(b.id, j, 121) - 0.5) * 0.3));
                V side = Unit(Cross(ahead, round ? outward : at.up)), top = Cross(side, ahead);
                DrawLeaf(at.p, ahead, side, top, at.w * Lerp(0.8, 1.2, Rnd(b.id, j, 122)), LeafyLight(at.p, top, s) + 0.05 + (Rnd(b.id, j, 123) - 0.5) * 0.16);
            }
        }
    }

#if UNITY_5_3_OR_NEWER
    // Turns a tree into a Unity mesh (use this on Unity's main thread). Unity's z points the other way, and it wants
    // corners clockwise. This part hasn't been tested in Unity.
    public static UnityEngine.Mesh ToUnity(TreeMesh tree)
    {
        var points = new List<UnityEngine.Vector3>();
        var normals = new List<UnityEngine.Vector3>();
        var colors = new List<UnityEngine.Color>();
        for (int i = 0; i < tree.positions.Count; i += 3)
        {
            points.Add(new UnityEngine.Vector3(tree.positions[i], tree.positions[i + 1], -tree.positions[i + 2]));
            normals.Add(new UnityEngine.Vector3(tree.normals[i], tree.normals[i + 1], -tree.normals[i + 2]));
            colors.Add(new UnityEngine.Color(tree.colors[i], tree.colors[i + 1], tree.colors[i + 2]));
        }
        var triangles = new List<int>();
        for (int i = 0; i < tree.index.Count; i += 3)
        {
            triangles.Add(tree.index[i]);
            triangles.Add(tree.index[i + 2]);
            triangles.Add(tree.index[i + 1]);
        }
        var mesh = new UnityEngine.Mesh { indexFormat = UnityEngine.Rendering.IndexFormat.UInt32 }; // for trees with over 65,535 corners
        mesh.SetVertices(points);
        mesh.SetNormals(normals);
        mesh.SetColors(colors);
        mesh.SetTriangles(triangles, 0);
        return mesh;
    }

    // Turns a tree's parts into a "tree" object with "trunk", "branches" and "leaves" inside it. Only the trunk has
    // colliders. Parts with nothing in them are left out. Use this on the main thread too. It also hasn't been tested in Unity.
    public static UnityEngine.GameObject ToUnityObject(TreeParts parts, UnityEngine.Material material)
    {
        var root = new UnityEngine.GameObject("tree");
        var trunk = AddPart(root, "trunk", parts.trunk, material);
        AddPart(root, "branches", parts.branches, material);
        AddPart(root, "leaves", parts.leaves, material);
        foreach (TreeMesh shape in parts.collision)
        {
            var collider = trunk.AddComponent<UnityEngine.MeshCollider>();
            collider.convex = true; // set before its mesh, so Unity only prepares it once
            collider.sharedMesh = ToUnity(shape);
        }
        return root;
    }

    static UnityEngine.GameObject AddPart(UnityEngine.GameObject root, string name, TreeMesh part, UnityEngine.Material material)
    {
        if (part.index.Count == 0) return null;
        var piece = new UnityEngine.GameObject(name);
        piece.transform.SetParent(root.transform, false);
        piece.AddComponent<UnityEngine.MeshFilter>().sharedMesh = ToUnity(part);
        piece.AddComponent<UnityEngine.MeshRenderer>().sharedMaterial = material;
        return piece;
    }
#endif
}
