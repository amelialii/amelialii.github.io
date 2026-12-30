// Draws the boba picture by following light through the cup, tea, ice and jelly.
//
//   clang++ -O3 -ffast-math -fno-finite-math-only -march=native -std=c++20 tools/boba.cpp -o /tmp/boba
//   /tmp/boba /tmp/desk.pam && cwebp -q 92 -alpha_q 100 /tmp/desk.pam -o src/desk/assets/boba.webp
//   /tmp/boba /tmp/phone.pam phone && cwebp -q 92 -alpha_q 100 /tmp/phone.pam -o tools/boba-phone.webp
//
// Lengths are in desk units: 1 is about 10 cm.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <thread>
#include <vector>
using std::max; using std::min; using std::vector;

struct Vec { double x = 0, y = 0, z = 0; };
static Vec operator+(Vec a, Vec b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static Vec operator-(Vec a, Vec b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static Vec operator*(Vec a, double s) { return {a.x * s, a.y * s, a.z * s}; }
static Vec operator*(Vec a, Vec b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static double dot(Vec a, Vec b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static Vec cross(Vec a, Vec b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static double length(Vec a) { return std::sqrt(dot(a, a)); }
static Vec unit(Vec a) { return a * (1 / length(a)); }
static Vec mix(Vec a, Vec b, double t) { return a * (1 - t) + b * t; }
static double top(Vec a) { return max(a.x, max(a.y, a.z)); }
static double smooth(double a, double b, double x) { x = std::clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3 - 2 * x); }

struct Random {
  uint64_t state;
  explicit Random(uint64_t seed) : state(seed) {
    for (int i = 0; i < 3; i++) { state ^= state >> 32; state *= 0xD6E8FEB86659FD93ull; state ^= state >> 29; state += 0x632BE59BD9B4E019ull; }
  }
  double operator()() {
    uint64_t z = (state += 0x9E3779B97F4A7C15ull);
    z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
    z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
    return ((z ^ (z >> 31)) >> 11) * 0x1p-53;
  }
};

// ---- shapes, in the same measurements as the desk
static const double H = 1.28, BASE = 0.335, SLOPE = (0.47 - 0.335) / H, WALL = 0.007, UNDER = 0.028;
static const double LEDGE = 0.95, LEDGE_DEPTH = 0.011, TEA = 1.1, MENISCUS = 0.016, LID = 0.005;

static double outer(double y) {
  double wall = BASE + SLOPE * y + LEDGE_DEPTH * smooth(LEDGE - 0.011, LEDGE + 0.011, y);
  for (double at : {0.07, 0.108}) wall -= 0.004 * std::exp(-std::pow((y - at) / 0.007, 2));
  return wall;
}
static double inner(double y) { return outer(y) - WALL; }
static double level(double r) { return TEA + MENISCUS * std::exp(-max(0.0, inner(TEA) - r) / 0.012); }

struct P2 { double r, y; };
enum Part { CUP, LIDS, SURFACE };
struct Ring { double r0, y0, r1, y1, nr0, ny0, nr1, ny1, gr, gy; Part part; bool wet; };
static vector<Ring> rings;

static vector<P2> spline(const vector<P2>& p, int steps) {
  vector<P2> out;
  int n = p.size();
  for (int i = 0; i <= steps; i++) {
    double at = double(i) / steps * (n - 1);
    int k = min(int(at), n - 2);
    double t = at - k, t2 = t * t, t3 = t2 * t;
    P2 a = p[max(k - 1, 0)], b = p[k], c = p[k + 1], d = p[min(k + 2, n - 1)];
    auto blend = [&](double a, double b, double c, double d) {
      double v0 = (c - a) / 2, v1 = (d - b) / 2;
      return (2 * b - 2 * c + v0 + v1) * t3 + (-3 * b + 3 * c - 2 * v0 - v1) * t2 + v0 * t + b;
    };
    out.push_back({blend(a.r, b.r, c.r, d.r), blend(a.y, b.y, c.y, d.y)});
  }
  return out;
}

static void addOutline(vector<P2> p, bool closed, Part part) {
  vector<P2> q;
  for (P2 a : p) if (q.empty() || std::hypot(a.r - q.back().r, a.y - q.back().y) > 1e-7) q.push_back({max(0.0, a.r), a.y});
  if (closed) q.push_back(q.front());
  int n = q.size() - 1;
  vector<P2> normals(n);
  for (int i = 0; i < n; i++) {
    double dr = q[i + 1].r - q[i].r, dy = q[i + 1].y - q[i].y, l = std::hypot(dr, dy);
    normals[i] = {dy / l, -dr / l};
  }
  auto soften = [&](int i, int j) {
    if (closed) j = (j + n) % n;
    if (j < 0 || j >= n || normals[i].r * normals[j].r + normals[i].y * normals[j].y < 0.8) return normals[i];
    P2 s{normals[i].r + normals[j].r, normals[i].y + normals[j].y};
    double l = std::hypot(s.r, s.y);
    return P2{s.r / l, s.y / l};
  };
  for (int i = 0; i < n; i++) {
    if (q[i].r < 1e-9 && q[i + 1].r < 1e-9) continue;
    P2 a = soften(i, i - 1), b = soften(i, i + 1);
    double middle = (q[i].y + q[i + 1].y) / 2;
    bool wet = part == CUP && normals[i].r * 0.97 + (normals[i].y > 0.5 ? -1 : 0) < -0.1 && middle < TEA + MENISCUS && middle > UNDER;
    rings.push_back({q[i].r, q[i].y, q[i + 1].r, q[i + 1].y, a.r, a.y, b.r, b.y, normals[i].r, normals[i].y, part, wet});
  }
}

static void buildCup() {
  vector<P2> p{{0, UNDER}, {0.15, UNDER}};
  for (P2 a : spline({{0.265, UNDER}, {0.29, 0.022}, {0.303, 0.009}, {0.314, 0.0005}, {0.325, 0.002}, {0.3335, 0.011}, {outer(0.024), 0.024}}, 40)) p.push_back(a);
  for (double y = 0.026; y < 0.13; y += 0.002) p.push_back({outer(y), y});
  for (double y = 0.13; y < 0.93; y += 0.05) p.push_back({outer(y), y});
  for (double y = 0.93; y < 0.972; y += 0.0015) p.push_back({outer(y), y});
  for (double y = 0.98; y < H - 0.035; y += 0.03) p.push_back({outer(y), y});
  double edge = outer(H - 0.04), cx = edge + 0.004, cy = H - 0.015;
  p.push_back({outer(H - 0.034), H - 0.034});
  for (int a = -95; a <= 165; a += 10) p.push_back({cx + 0.011 * std::cos(a * M_PI / 180), cy + 0.011 * std::sin(a * M_PI / 180)});
  for (double y = H - 0.025; y > TEA + MENISCUS + 0.01; y -= 0.03) p.push_back({inner(y), y});
  p.push_back({inner(TEA + MENISCUS), TEA + MENISCUS});
  for (double y = TEA; y > 0.972; y -= 0.03) p.push_back({inner(y), y});
  for (double y = 0.972; y > 0.93; y -= 0.0015) p.push_back({inner(y), y});
  for (double y = 0.93; y > 0.13; y -= 0.05) p.push_back({inner(y), y});
  for (double y = 0.13; y > 0.066; y -= 0.002) p.push_back({inner(y), y});
  double floor = UNDER + WALL, corner = 0.028, bend = inner(floor + corner) - corner;
  for (int a = 0; a <= 90; a += 6) p.push_back({bend + corner * std::cos(a * M_PI / 180), floor + corner - corner * std::sin(a * M_PI / 180)});
  p.push_back({0.15, floor});
  p.push_back({0, floor});
  addOutline(p, false, CUP);
}

static void buildLid() {
  double R = outer(H);
  vector<P2> out = spline({{R + 0.033, H - 0.078}, {R + 0.037, H - 0.071}, {R + 0.031, H - 0.064}, {R + 0.022, H - 0.057}, {R + 0.02, H - 0.045},
    {R + 0.02, H - 0.012}, {R + 0.014, H + 0.002}, {R + 0.002, H + 0.006}, {R - 0.014, H + 0.004}, {R - 0.022, H - 0.004}, {R - 0.03, H + 0.004}}, 100);
  for (int i = 0; i < 90; i++) {
    double a = i / 89.0 * 1.39;
    out.push_back({(R - 0.033) * std::pow(std::cos(a), 0.76), H + 0.022 + 0.385 * std::sin(a)});
  }
  P2 end = out.back();
  for (P2 a : spline({{end.r - 0.004, end.y + 0.005}, {end.r - 0.011, end.y + 0.006}, {end.r - 0.016, end.y + 0.001}}, 12)) out.push_back(a);
  vector<P2> in;
  int n = out.size();
  for (int i = 0; i < n; i++) {
    P2 a = out[max(i - 1, 0)], b = out[min(i + 1, n - 1)];
    double dr = b.r - a.r, dy = b.y - a.y, l = std::hypot(dr, dy);
    in.push_back({out[i].r - dy / l * LID, out[i].y + dr / l * LID});
  }
  out.insert(out.end(), in.rbegin(), in.rend());
  addOutline(out, true, LIDS);
}

static void buildSurface() {
  double edge = inner(TEA + MENISCUS);
  vector<P2> p{{edge, TEA + MENISCUS}};
  for (int i = 1; i <= 40; i++) { double r = edge - 0.09 * std::pow(i / 40.0, 1.6); p.push_back({r, level(r)}); }
  p.push_back({0.2, TEA});
  p.push_back({0, TEA});
  addOutline(p, false, SURFACE);
}

struct Node { double rmin, rmax, ymin, ymax; int left, right, first, count; };
static vector<Node> nodes;
static int buildNodes(int first, int count) {
  Node node{1e9, 0, 1e9, -1e9, -1, -1, first, count};
  for (int i = first; i < first + count; i++) {
    const Ring& s = rings[i];
    node.rmin = min(node.rmin, min(s.r0, s.r1) - 1e-6); node.rmax = max(node.rmax, max(s.r0, s.r1) + 1e-6);
    node.ymin = min(node.ymin, min(s.y0, s.y1) - 1e-6); node.ymax = max(node.ymax, max(s.y0, s.y1) + 1e-6);
  }
  int id = nodes.size();
  nodes.push_back(node);
  if (count > 2) {
    bool tall = node.ymax - node.ymin > node.rmax - node.rmin;
    std::sort(rings.begin() + first, rings.begin() + first + count, [&](const Ring& a, const Ring& b) { return tall ? a.y0 + a.y1 < b.y0 + b.y1 : a.r0 + a.r1 < b.r0 + b.r1; });
    int l = buildNodes(first, count / 2), r = buildNodes(first + count / 2, count - count / 2);
    nodes[id].left = l; nodes[id].right = r;
  }
  return id;
}

struct Box { Vec at; Vec axis[3]; Vec half; double corner; double spin = -1; };
static Vec into(const Box& b, Vec v) { return {dot(v, b.axis[0]), dot(v, b.axis[1]), dot(v, b.axis[2])}; }
static Vec outOf(const Box& b, Vec v) { return b.axis[0] * v.x + b.axis[1] * v.y + b.axis[2] * v.z; }
static double distance(const Box& b, Vec p) {
  Vec q{std::fabs(p.x) - b.half.x + b.corner, std::fabs(p.y) - b.half.y + b.corner, std::fabs(p.z) - b.half.z + b.corner};
  Vec o{max(q.x, 0.0), max(q.y, 0.0), max(q.z, 0.0)};
  return length(o) + min(top(q), 0.0) - b.corner;
}
static Vec slope(const Box& b, Vec p) {
  const double e = 1e-5;
  return unit({distance(b, {p.x + e, p.y, p.z}) - distance(b, {p.x - e, p.y, p.z}), distance(b, {p.x, p.y + e, p.z}) - distance(b, {p.x, p.y - e, p.z}), distance(b, {p.x, p.y, p.z + e}) - distance(b, {p.x, p.y, p.z - e})});
}
static void turn(Box& b, double rx, double ry, double rz) {
  double cx = std::cos(rx), sx = std::sin(rx), cy = std::cos(ry), sy = std::sin(ry), cz = std::cos(rz), sz = std::sin(rz);
  auto spin = [&](Vec v) {
    v = {v.x * cz - v.y * sz, v.x * sz + v.y * cz, v.z};
    v = {v.x, v.y * cx - v.z * sx, v.y * sx + v.z * cx};
    return Vec{v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy};
  };
  b.axis[0] = spin({1, 0, 0}); b.axis[1] = spin({0, 1, 0}); b.axis[2] = spin({0, 0, 1});
}

static vector<Box> ice, jelly;
static void buildIce() {
  // angle around the cup, distance from the middle, height, tilt
  const double places[][5] = {{-28, .315, 1.045, .16, -.10}, {38, .31, 1.03, -.12, .22}, {98, .30, 1.05, .2, .1}, {155, .29, 1.03, -.2, .15}, {212, .30, 1.045, .12, -.2}, {272, .305, 1.035, -.15, -.1}};
  Random rnd(5);
  for (auto& p : places) {
    double a = p[0] * M_PI / 180;
    Box b;
    b.half = {0.108 + 0.012 * rnd(), 0.1 + 0.012 * rnd(), 0.1 + 0.012 * rnd()};
    b.corner = 0.034;
    b.at = {std::sin(a) * p[1], p[2] + 0.012, std::cos(a) * p[1]};
    turn(b, p[3], a + 0.12 * (rnd() - 0.5), p[4]);
    for (int tries = 0; tries < 200; tries++) {
      double worst = 1;
      for (int i = 0; i < 27; i++) {
        Vec c = outOf(b, {(i % 3 - 1) * (b.half.x - 0.01), (i / 3 % 3 - 1) * (b.half.y - 0.01), (i / 9 - 1) * (b.half.z - 0.01)}) + b.at;
        worst = min(worst, inner(c.y) - std::hypot(c.x, c.z) - 0.004);
      }
      if (worst > 0) break;
      b.at.x *= 0.99; b.at.z *= 0.99;
    }
    ice.push_back(b);
  }
}

static void buildJelly() {
  const int count = 72;
  Random rnd(4);
  for (int i = 0; i < count; i++) {
    Box b;
    double a = rnd() * 6.2832, r = std::sqrt(rnd()) * 0.27;
    b.at = {std::cos(a) * r, 0.2 + rnd() * 0.7, std::sin(a) * r};
    b.half = {0.041 + rnd() * 0.012, 0.041 + rnd() * 0.012, 0.041 + rnd() * 0.012};
    b.corner = 0.009;
    turn(b, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
    if (rnd() < 0.8) b.spin = rnd() * 6.28;
    jelly.push_back(b);
  }
  auto reach = [](const Box& b, Vec d) { return std::fabs(dot(b.axis[0], d)) * b.half.x + std::fabs(dot(b.axis[1], d)) * b.half.y + std::fabs(dot(b.axis[2], d)) * b.half.z; };
  for (int step = 0; step < 400; step++) {
    for (Box& b : jelly) b.at.y -= 0.009 * (1 - step / 440.0);
    for (int i = 0; i < count; i++) for (int j = i + 1; j < count; j++) {
      Vec push = jelly[i].at - jelly[j].at;
      const double apart = 0.128;
      double d = length(push);
      if (d >= apart) continue;
      push = push * ((apart - d) / d / 2);
      jelly[i].at = jelly[i].at + push; jelly[j].at = jelly[j].at - push;
    }
    for (Box& b : jelly) {
      if (b.spin >= 0) {
        Vec out = unit({b.at.x, -0.105 * std::hypot(b.at.x, b.at.z), b.at.z}), side = unit(cross({0, 1, 0}, out)), rise = cross(out, side);
        b.axis[2] = out; b.axis[0] = side * std::cos(b.spin) + rise * std::sin(b.spin); b.axis[1] = rise * std::cos(b.spin) - side * std::sin(b.spin);
      }
      b.at.y = max(b.at.y, UNDER + WALL + 0.002 + reach(b, {0, 1, 0}));
      double d = std::hypot(b.at.x, b.at.z) + 1e-9;
      double limit = inner(b.at.y) - 0.002 - reach(b, {b.at.x / d, 0, b.at.z / d}) * 0.97;
      if (d > limit) { b.at.x *= limit / d; b.at.z *= limit / d; }
    }
  }
}

static const Vec STRAW_AT{0, 1.44, 0}, STRAW_UP{std::sin(0.12), std::cos(0.12), 0};
static const double STRAW_OUT = 0.06, STRAW_IN = 0.0515, STRAW_HALF = 0.81;

// ---- quick lookups for the inside of the drink
static const double CELL = 0.0125, CUBE_CELL = 0.05;
static const int NX = 82, NY = 92, CX = 21, CY = 23;
static vector<float> room;
static vector<vector<int>> cubesNear;
static double ringDistance(double r, double y) {
  double best = 1e9;
  for (const Ring& s : rings) {
    double dr = s.r1 - s.r0, dy = s.y1 - s.y0, t = std::clamp(((r - s.r0) * dr + (y - s.y0) * dy) / (dr * dr + dy * dy), 0.0, 1.0);
    best = min(best, std::hypot(r - s.r0 - t * dr, y - s.y0 - t * dy));
  }
  return best;
}
static void buildLookups() {
  const int FR = 200, FY = 400;
  vector<double> flat(FR * FY);
  for (int j = 0; j < FY; j++) for (int i = 0; i < FR; i++) flat[j * FR + i] = ringDistance((i + 0.5) * 0.0035, (j + 0.5) * 0.003);
  room.assign(NX * NY * NX, 0);
  for (int y = 0; y < NY; y++) for (int z = 0; z < NX; z++) for (int x = 0; x < NX; x++) {
    Vec p{(x + 0.5 - NX / 2) * CELL, (y + 0.5) * CELL, (z + 0.5 - NX / 2) * CELL};
    double r = std::hypot(p.x, p.z);
    double d = flat[min(FY - 1, int(p.y / 0.003)) * FR + min(FR - 1, int(r / 0.0035))] - 0.0024;
    for (const Box& b : ice) d = min(d, std::fabs(distance(b, into(b, p - b.at))));
    Vec w = p - STRAW_AT;
    double along = dot(w, STRAW_UP), away = length(w - STRAW_UP * along);
    d = min(d, std::hypot(max(0.0, std::fabs(away - 0.056) - 0.0045), max(0.0, std::fabs(along) - STRAW_HALF)));
    room[(y * NX + z) * NX + x] = max(0.0, d - CELL * 0.8661);
  }
  cubesNear.assign(CX * CY * CX, {});
  for (int y = 0; y < CY; y++) for (int z = 0; z < CX; z++) for (int x = 0; x < CX; x++) {
    Vec p{(x + 0.5 - CX / 2.0) * CUBE_CELL, (y + 0.5) * CUBE_CELL, (z + 0.5 - CX / 2.0) * CUBE_CELL};
    for (int i = 0; i < int(jelly.size()); i++) if (distance(jelly[i], into(jelly[i], p - jelly[i].at)) < CUBE_CELL * 0.8661) cubesNear[(y * CX + z) * CX + x].push_back(i);
  }
}
static double clearance(Vec p) {
  int x = std::floor(p.x / CELL) + NX / 2, y = p.y / CELL, z = std::floor(p.z / CELL) + NX / 2;
  if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NX) return 0;
  return room[(y * NX + z) * NX + x];
}
static bool inJelly(Vec p) {
  int x = std::floor(p.x / CUBE_CELL + CX / 2.0), y = p.y / CUBE_CELL, z = std::floor(p.z / CUBE_CELL + CX / 2.0);
  if (x < 0 || y < 0 || z < 0 || x >= CX || y >= CY || z >= CX) return false;
  for (int i : cubesNear[(y * CX + z) * CX + x]) if (distance(jelly[i], into(jelly[i], p - jelly[i].at)) < 0) return true;
  return false;
}

static double speck(int x, int y, int z) {
  uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return ((h ^ (h >> 16)) & 0xffffff) / double(0xffffff) * 2 - 1;
}
static double noise(Vec p) {
  int x = std::floor(p.x), y = std::floor(p.y), z = std::floor(p.z);
  double u = p.x - x, v = p.y - y, w = p.z - z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  auto row = [&](int j, int k) { return speck(x, y + j, z + k) * (1 - u) + speck(x + 1, y + j, z + k) * u; };
  return (row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w;
}

// ---- what a ray meets next
enum Kind { NOTHING, RING, ICE, STRAW, GROUND };
struct Hit { double t = 1e9; Kind kind = NOTHING; int index = 0; Vec n, g; };

static void meetRings(Vec o, Vec d, Hit& hit) {
  double a = d.x * d.x + d.z * d.z, b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z;
  int stack[64], size = 0, found = -1;
  double foundAt = 0;
  auto touches = [&](const Node& n) {
    double t0 = 0, t1 = hit.t;
    if (std::fabs(d.y) > 1e-12) {
      double u = (n.ymin - o.y) / d.y, v = (n.ymax - o.y) / d.y;
      if (u > v) std::swap(u, v);
      t0 = max(t0, u); t1 = min(t1, v);
      if (t0 > t1) return false;
    } else if (o.y < n.ymin || o.y > n.ymax) return false;
    if (a > 1e-14) {
      double disc = b * b - a * (c - n.rmax * n.rmax);
      if (disc < 0) return false;
      double s = std::sqrt(disc);
      t0 = max(t0, (-b - s) / a); t1 = min(t1, (-b + s) / a);
      if (t0 > t1) return false;
    } else if (c > n.rmax * n.rmax) return false;
    if (n.rmin > 0) {
      double q = n.rmin * n.rmin;
      if (c + t0 * (2 * b + t0 * a) < q && c + t1 * (2 * b + t1 * a) < q) return false;
    }
    return true;
  };
  stack[size++] = 0;
  while (size) {
    const Node& n = nodes[stack[--size]];
    if (!touches(n)) continue;
    if (n.left >= 0) { stack[size++] = n.left; stack[size++] = n.right; continue; }
    for (int i = n.first; i < n.first + n.count; i++) {
      const Ring& s = rings[i];
      double dy = s.y1 - s.y0, dr = s.r1 - s.r0;
      if (std::fabs(dy) < 1e-8) {
        if (std::fabs(d.y) < 1e-12) continue;
        double t = (s.y0 - o.y) / d.y;
        if (t < 1e-7 || t >= hit.t) continue;
        double at = (std::sqrt(c + t * (2 * b + t * a)) - s.r0) / dr;
        if (at < 0 || at > 1) continue;
        hit.t = t; found = i; foundAt = at;
        continue;
      }
      double k = dr / dy, e = s.r0 + k * (o.y - s.y0), A = a - k * k * d.y * d.y, B = b - k * d.y * e, C = c - e * e;
      double disc = B * B - A * C;
      if (disc < 0) continue;
      double root = std::sqrt(disc), t[2];
      if (std::fabs(A) < 1e-12) { t[0] = t[1] = -C / (2 * B); }
      else { double q = -(B + std::copysign(root, B)); t[0] = q / A; t[1] = q == 0 ? 1e9 : C / q; }
      for (double u : t) {
        if (!(u > 1e-7) || u >= hit.t) continue;
        double y = o.y + u * d.y, at = (y - s.y0) / dy;
        if (at < 0 || at > 1 || s.r0 + at * dr < 0) continue;
        hit.t = u; found = i; foundAt = at;
      }
    }
  }
  if (found < 0) return;
  const Ring& s = rings[found];
  Vec p = o + d * hit.t;
  double r = max(1e-9, std::hypot(p.x, p.z)), x = p.x / r, z = p.z / r;
  double nr = s.nr0 + (s.nr1 - s.nr0) * foundAt, ny = s.ny0 + (s.ny1 - s.ny0) * foundAt;
  hit.kind = RING; hit.index = found;
  hit.n = unit({nr * x, ny, nr * z});
  hit.g = {s.gr * x, s.gy, s.gr * z};
}

static void meetIce(Vec o, Vec d, Hit& hit) {
  for (int i = 0; i < int(ice.size()); i++) {
    const Box& b = ice[i];
    Vec w = o - b.at;
    double reach = length(b.half), m = dot(w, d), c = dot(w, w) - reach * reach, disc = m * m - c;
    if (disc < 0 || (c > 0 && m > 0)) continue;
    double root = std::sqrt(disc), t = max(2e-5, -m - root), last = min(hit.t, -m + root);
    if (t > last) continue;
    Vec p = into(b, w), v = into(b, d);
    double before = distance(b, p + v * t), side = before < 0 ? -1 : 1;
    for (int step = 0; step < 160 && t < last; step++) {
      double go = max(6e-5, std::fabs(before)), next = distance(b, p + v * (t + go));
      if (next * side < 0) {
        double at = t + go * std::fabs(before) / (std::fabs(before) + std::fabs(next));
        if (at < hit.t && at > 1e-5) { hit.t = at; hit.kind = ICE; hit.index = i; hit.g = hit.n = outOf(b, slope(b, p + v * at)); }
        break;
      }
      t += go; before = next;
    }
  }
}

static void meetStraw(Vec o, Vec d, Hit& hit) {
  Vec w = o - STRAW_AT;
  double along = dot(w, STRAW_UP), rise = dot(d, STRAW_UP);
  Vec p = w - STRAW_UP * along, v = d - STRAW_UP * rise;
  double a = dot(v, v), b = dot(p, v), c = dot(p, p);
  if (a > 1e-12) for (double radius : {STRAW_OUT, STRAW_IN}) {
    double disc = b * b - a * (c - radius * radius);
    if (disc < 0) continue;
    double root = std::sqrt(disc);
    for (double t : {(-b - root) / a, (-b + root) / a}) {
      if (t < 1e-6 || t >= hit.t || std::fabs(along + t * rise) > STRAW_HALF) continue;
      hit.t = t; hit.kind = STRAW;
      hit.g = hit.n = unit(p + v * t) * (radius == STRAW_OUT ? 1 : -1);
    }
  }
  if (std::fabs(rise) > 1e-12) for (double end : {-STRAW_HALF, STRAW_HALF}) {
    double t = (end - along) / rise;
    if (t < 1e-6 || t >= hit.t) continue;
    double r = length(p + v * t);
    if (r < STRAW_IN || r > STRAW_OUT) continue;
    hit.t = t; hit.kind = STRAW; hit.g = hit.n = STRAW_UP * (end > 0 ? 1 : -1);
  }
}

// ---- light and materials
static const Vec PAGE{0.9216, 0.9047, 0.8632};
static const Vec WINDOW = unit({-0.72, 0.45, 0.45});
static const Vec TEA_COLOR{0.948, 0.846, 0.635}, JELLY_COLOR{0.998, 0.993, 0.982};
static const double TEA_DENSITY = 55, JELLY_DENSITY = 85, WAVER = 0.012;
static Vec behind, groundColor;

// Photographers stand dark cards on both sides of clear objects, just out of
// the picture, so their edges show against a pale background.
static double cards(Vec d) {
  double flat = std::hypot(d.x, d.z);
  if (flat < 1e-6) return 1;
  double turn = std::acos(std::clamp((d.x * behind.x + d.z * behind.z) / flat, -1.0, 1.0)) * 180 / M_PI;
  return 1 - 0.7 * smooth(9, 24, turn) * (1 - smooth(50, 78, turn)) * (1 - smooth(0.55, 0.85, d.y));
}

static Vec sky(Vec d) {
  Vec front = Vec{0.45, 0.44, 0.425} * (1 - 0.45 * smooth(0.1, 0.9, d.x));
  Vec light = mix(front, PAGE, smooth(-0.1, 0.4, -d.z));
  light = mix(light, Vec{0.86, 0.85, 0.83}, smooth(0.3, 0.95, d.y));
  double facing = max(0.0, dot(d, WINDOW));
  return light * cards(d) + Vec{1, 0.975, 0.94} * (4 * std::pow(facing, 5));
}

static Vec anyWay(Random& rnd) {
  double z = 1 - 2 * rnd(), a = 6.283185307 * rnd(), r = std::sqrt(max(0.0, 1 - z * z));
  return {r * std::cos(a), r * std::sin(a), z};
}

static bool cross(Vec& d, Vec n, double from, double to, Random& rnd) {
  double c = -dot(d, n);
  if (c < 0) { n = n * -1; c = -c; }
  double eta = from / to, s2 = eta * eta * (1 - c * c);
  if (s2 < 1) {
    double ct = std::sqrt(1 - s2), rs = (from * c - to * ct) / (from * c + to * ct), rp = (to * c - from * ct) / (to * c + from * ct);
    if (rnd() >= (rs * rs + rp * rp) / 2) { d = unit(d * eta + n * (eta * c - ct)); return true; }
  }
  d = unit(d + n * (2 * c));
  return false;
}

enum Medium { AIR, PLASTIC, DRINK, FROZEN };
static const double BEND[] = {1.0, 1.575, 1.35, 1.31};

struct Light { Vec color; double through = 0; };

static Light follow(Vec o, Vec d, Random& rnd) {
  Light result;
  Vec weight{1, 1, 1}, first = d;
  Medium medium = AIR;
  int sheets = 0, cubes = 0;
  bool straight = true;
  auto leave = [&](Vec glow) {
    if (straight && dot(d, first) > 0.985) result.through += (weight.x + weight.y + weight.z) / 3;
    else result.color = result.color + weight * glow;
  };
  auto dim = [&]() {
    double keep = top(weight);
    if (keep > 0.25) return true;
    if (rnd() * 0.5 >= keep) return false;
    weight = weight * (0.5 / keep);
    return true;
  };
  for (int bounce = 0; bounce < 1500; bounce++) {
    Hit hit;
    if (medium == DRINK) {
      double go = -std::log(1 - rnd()) / TEA_DENSITY;
      bool open = go < clearance(o);
      if (!open) {
        hit.t = go;
        meetRings(o, d, hit); meetIce(o, d, hit); meetStraw(o, d, hit);
        open = hit.kind == NOTHING;
      }
      if (open) {
        o = o + d * go;
        bool soft = inJelly(o);
        if (soft && rnd() * TEA_DENSITY >= JELLY_DENSITY) continue;
        if (soft) weight = weight * JELLY_COLOR;
        else {
          double swirl = 1 + 0.22 * noise(o * 3.1) + 0.12 * noise(o * 8.3);
          weight = weight * Vec{1 - (1 - TEA_COLOR.x) * swirl, 1 - (1 - TEA_COLOR.y) * swirl, 1 - (1 - TEA_COLOR.z) * swirl};
        }
        d = anyWay(rnd);
        straight = false;
        if (!dim()) break;
        continue;
      }
    } else {
      if (d.y < 0 && medium == AIR) { hit.t = -o.y / d.y; hit.kind = GROUND; if (hit.t < 1e-9) hit.t = 1e-9; }
      meetRings(o, d, hit); meetIce(o, d, hit); meetStraw(o, d, hit);
      if (hit.kind == NOTHING) { leave(sky(d)); break; }
    }
    o = o + d * hit.t;
    if (hit.kind == GROUND) {
      if (straight && dot(d, first) > 0.985) { leave({}); break; }
      double away = std::hypot(o.x, o.z);
      if (away > 1.4) { leave(PAGE * (1 + (cards(d) - 1) * smooth(1.4, 6, away))); break; }
      weight = weight * groundColor;
      Vec up = anyWay(rnd); up.y += 1;
      d = unit(up); o.y = 1e-7;
      straight = false;
      if (!dim()) break;
      continue;
    }
    if (hit.kind == STRAW) {
      Vec n = dot(d, hit.n) < 0 ? hit.n : hit.n * -1;
      double c = -dot(d, n), shine = 0.026 + 0.974 * std::pow(1 - c, 5);
      bool glossy = rnd() < 0.5;
      weight = weight * (2 * (glossy ? shine : 1 - shine));
      if (glossy) {
        Vec m = unit(n + anyWay(rnd) * (0.34 * rnd()));
        d = unit(d - m * (2 * dot(d, m)));
        if (dot(d, n) <= 0) break;
      } else {
        weight = weight * Vec{0.010, 0.009, 0.0085};
        d = unit(n + anyWay(rnd));
      }
      straight = false;
      if (!dim()) break;
      continue;
    }
    bool entering = dot(d, hit.g) < 0;
    if (hit.kind == RING && rings[hit.index].part == SURFACE) {
      if (medium != AIR && medium != DRINK) continue;
      Medium next = entering ? DRINK : AIR;
      if (next == medium) continue;
      if (cross(d, hit.n, BEND[medium], BEND[next], rnd)) medium = next; else straight = false;
      continue;
    }
    if (hit.kind == ICE) {
      int next = max(0, cubes + (entering ? 1 : -1));
      if (cubes && next) { cubes = next; continue; }
      Medium to = next ? FROZEN : o.y < level(std::hypot(o.x, o.z)) ? DRINK : AIR;
      Vec n = unit(hit.n + Vec{noise(o * 24), noise(o * 24 + Vec{9, 2, 4}), noise(o * 24 + Vec{3, 7, 1})} * 0.05);
      if (to == medium) { cubes = next; continue; }
      if (cross(d, n, BEND[medium], BEND[to], rnd)) { medium = to; cubes = next; } else straight = false;
      continue;
    }
    int next = max(0, sheets + (entering ? 1 : -1));
    if (sheets && next) { sheets = next; continue; }
    Medium to = next ? PLASTIC : rings[hit.index].wet ? DRINK : AIR;
    Vec w = o * 7.0;
    double side = hit.g.x * o.x + hit.g.z * o.z + hit.g.y * 0.3 > 0 ? WAVER : -WAVER;
    Vec n = unit(hit.n + Vec{noise(w), noise(w + Vec{5, 1, 8}), noise(w + Vec{2, 6, 3})} * side);
    if (dot(n, d) * dot(hit.g, d) <= 0) n = hit.g;
    if (cross(d, n, BEND[medium], BEND[to], rnd)) { medium = to; sheets = next; } else straight = false;
  }
  return result;
}

template <class Work> static void everyDot(int W, int HH, Work work) {
  std::atomic<int> line{0};
  vector<std::thread> crew;
  for (unsigned k = 0; k < std::thread::hardware_concurrency(); k++) {
    crew.emplace_back([&] { for (int y; (y = line++) < HH;) for (int x = 0; x < W; x++) work(x, y); });
  }
  for (auto& t : crew) t.join();
}

// Clears the grain by averaging spots that look alike. Each half of the light is
// cleaned with likenesses judged from the other half.
static vector<float> clearGrain(vector<float>* half, int W, int HH) {
  const int REACH = 6, PATCH = 2;
  const double STRENGTH = 0.75;
  int n = W * HH;
  vector<float> spread(n * 4), soft(n * 4), out(n * 4);
  for (int i = 0; i < n * 4; i++) { float d = half[0][i] - half[1][i]; spread[i] = d * d / 2; }
  everyDot(W, HH, [&](int x, int y) {
    for (int c = 0; c < 4; c++) {
      double sum = 0; int count = 0;
      for (int j = max(0, y - 3); j <= min(HH - 1, y + 3); j++) for (int i = max(0, x - 3); i <= min(W - 1, x + 3); i++) { sum += spread[(j * W + i) * 4 + c]; count++; }
      soft[(y * W + x) * 4 + c] = sum / count;
    }
  });
  everyDot(W, HH, [&](int x, int y) {
    double total[4] = {}, plain[4] = {};
    for (int side = 0; side < 2; side++) {
      const vector<float>&judge = half[side], &paint = half[1 - side];
      double sum[4] = {}, weights = 0;
      for (int dy = -REACH; dy <= REACH; dy++) for (int dx = -REACH; dx <= REACH; dx++) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= HH) continue;
        double unlike = 0; int count = 0;
        for (int j = -PATCH; j <= PATCH; j++) for (int i = -PATCH; i <= PATCH; i++) {
          int ax = x + i, ay = y + j, bx = ax + dx, by = ay + dy;
          if (min(ax, bx) < 0 || min(ay, by) < 0 || max(ax, bx) >= W || max(ay, by) >= HH) continue;
          int a = (ay * W + ax) * 4, b = (by * W + bx) * 4;
          for (int c = 0; c < 4; c++) {
            double d = judge[a + c] - judge[b + c], va = soft[a + c], vb = soft[b + c];
            unlike += (d * d - (va + min(va, vb))) / (1e-7 + 0.3 * (va + vb));
            count++;
          }
        }
        double w = std::exp(-max(0.0, unlike / max(1, count)));
        const float* p = &paint[((y + dy) * W + x + dx) * 4];
        for (int c = 0; c < 4; c++) sum[c] += p[c] * w;
        weights += w;
      }
      for (int c = 0; c < 4; c++) { total[c] += sum[c] / weights / 2; plain[c] += half[side][(y * W + x) * 4 + c] / 2; }
    }
    for (int c = 0; c < 4; c++) out[(y * W + x) * 4 + c] = plain[c] + (total[c] - plain[c]) * STRENGTH;
  });
  return out;
}

static double encode(double x) { return x <= 0.0031308 ? 12.92 * x : 1.055 * std::pow(x, 1 / 2.4) - 0.055; }
static double decode(double x) { return x <= 0.04045 ? x / 12.92 : std::pow((x + 0.055) / 1.055, 2.4); }
static double film(double x) { return x < 0.93 ? x : 0.93 + 0.07 * (1 - std::exp((0.93 - x) / 0.07)); }

// The browser blends pictures by their screen colors. Picking the see-through
// amount from two backgrounds makes the cup look right on the page and on a shadow.
static void save(const char* path, const vector<float>& image, int W, int HH) {
  const double page[] = {246 / 255.0, 244 / 255.0, 239 / 255.0}, shade[] = {205 / 255.0, 199 / 255.0, 192 / 255.0};
  FILE* file = std::fopen(path, "wb");
  std::fprintf(file, "P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, HH);
  for (int i = 0; i < W * HH; i++) {
    const float* dot = &image[i * 4];
    double seen[3], cover = 1, brightest = 0;
    for (int c = 0; c < 3; c++) {
      seen[c] = encode(film(dot[c] + dot[3] * decode(page[c])));
      cover -= (seen[c] - encode(film(dot[c] + dot[3] * decode(shade[c])))) / (page[c] - shade[c]) / 3;
    }
    for (int c = 0; c < 3; c++) brightest = max(brightest, seen[c] - (1 - cover) * page[c]);
    cover = std::clamp(max(cover, brightest), 0.0, 1.0);
    unsigned char out[4] = {0, 0, 0, (unsigned char)std::lround(cover * 255)};
    if (out[3]) for (int c = 0; c < 3; c++) out[c] = std::lround(std::clamp((seen[c] - (1 - cover) * page[c]) / cover, 0.0, 1.0) * 255);
    std::fwrite(out, 1, 4, file);
  }
  std::fclose(file);
}

// The desk and the phone picture look at the cup from different spots, measured
// from the middle of its base. src/desk/boba.js places the picture with the
// same MIDDLE and size.
static const Vec DESK_EYE{-2.87, 3.9, 13.2}, PHONE_EYE{-0.4, 6.35, 11.15}, MIDDLE{0.03, 1.12, 0};
static const double WIDE = 1.24, HIGH = 2.44;

int main(int count, char** words) {
  if (count < 2) { std::puts("Say where to save the picture, for example: boba desk.pam"); return 1; }
  bool phone = count > 2 && std::string(words[2]) == "phone";
  const Vec eye = phone ? PHONE_EYE : DESK_EYE;
  const double scale = phone ? 280 : 400;
  const int samples = count > 3 ? std::atoi(words[3]) : 400, W = std::lround(WIDE * scale), HH = std::lround(HIGH * scale);
  const Vec ahead = unit(MIDDLE - eye), right = unit(cross(ahead, Vec{0, 1, 0})), up = cross(right, ahead);

  behind = unit({ahead.x, 0, ahead.z});
  buildCup(); buildLid(); buildSurface(); buildIce(); buildJelly();
  buildNodes(0, rings.size());
  buildLookups();

  Vec sum;
  Random rnd(1);
  for (int i = 0; i < 200000; i++) { Vec way = anyWay(rnd); way.y += 1; sum = sum + sky(unit(way)); }
  sum = sum * (1 / 200000.0);
  groundColor = {min(0.95, PAGE.x / sum.x), min(0.95, PAGE.y / sum.y), min(0.95, PAGE.z / sum.z)};

  vector<float> half[2] = {vector<float>(W * HH * 4), vector<float>(W * HH * 4)};
  everyDot(W, HH, [&](int x, int y) {
    for (int side = 0; side < 2; side++) {
      Random rnd((uint64_t(y) << 32 | uint32_t(x)) * 2 + side + 77);
      Vec color;
      double through = 0, share = 2.0 / samples;
      for (int s = 0; s < samples / 2; s++) {
        double u = ((x + rnd()) / W - 0.5) * WIDE, v = (0.5 - (y + rnd()) / HH) * HIGH;
        Light light = follow(eye, unit(MIDDLE + right * u + up * v - eye), rnd);
        if (!std::isfinite(light.color.x + light.color.y + light.color.z)) continue;
        color = color + light.color * share;
        through += light.through * share;
      }
      float* dot = &half[side][(y * W + x) * 4];
      dot[0] = color.x; dot[1] = color.y; dot[2] = color.z; dot[3] = through;
    }
  });
  save(words[1], clearGrain(half, W, HH), W, HH);
}
