// Draws the mug picture with the light it shares with the boba. The finish is
// matte and the heart is plain, so the mug fits beside the velvet cats.
//
//   clang++ -O3 -ffast-math -fno-finite-math-only -march=native -std=c++20 tools/mug.cpp -o /tmp/mug
//   /tmp/mug /tmp/desk.pam && cwebp -near_lossless 40 /tmp/desk.pam -o src/desk/assets/mug.webp
//   /tmp/mug /tmp/phone.pam phone && cwebp -near_lossless 40 /tmp/phone.pam -o tools/mug-phone.webp
//
// Lengths are in desk units: 1 is about 10 cm.
#include "light.h"

static const double HEIGHT = 1.12, RADIUS = 0.42, WALL = 0.066, FLOOR = 0.1, COFFEE = HEIGHT - 0.034;
static const double GLAZE_ROUGHNESS = 0.26, COFFEE_ROUGHNESS = 0.32, GLAZE_SHINE = 0.04, COFFEE_SHINE = 0.022, EDGE_SHINE = 0.3;
static const Vec CERAMIC{0.6, 0.582, 0.5625}, MILK{0.86, 0.76, 0.61};
static const Vec CREMA{0.4, 0.165, 0.045}, PALE_CREMA{0.47, 0.22, 0.07}, RIM_CREMA{0.6, 0.36, 0.16}, HEART_GLOW{0.56, 0.32, 0.14};
static double turnCos, turnSin;
static Vec toEye;

// ---- the shape, as distances to its surface
static double across(double a, double b) { return std::sqrt(a * a + b * b); }
static double join(double a, double b, double soft) { double k = max(soft - std::abs(a - b), 0.0) / soft; return min(a, b) - k * k * soft * 0.25; }
static double carve(double a, double hole, double soft) { double k = max(soft - std::abs(a + hole), 0.0) / soft; return max(a, -hole) + k * k * soft * 0.25; }

static double tub(Vec p, double radius, double floor, double corner) {
  double side = across(p.x, p.z) - radius + corner, below = floor - p.y + corner;
  return min(max(side, below), 0.0) + across(max(side, 0.0), max(below, 0.0)) - corner;
}
static double handle(Vec p) {
  const double wide = 0.255, high = 0.275, thick = 0.056;
  double x = (p.x - 0.44) / wide, y = (p.y - 0.55) / high, far = across(x, y), slope = across(x / wide, y / high);
  double ring = slope > 1e-9 ? far * (far - 1) / slope : wide;
  return across(ring, p.z * 0.84) - thick;
}
static double cup(Vec p) {
  double body = tub(p, RADIUS, 0.004, 0.16);
  if (p.x > 0.2) body = join(body, handle(p), 0.1);
  return carve(carve(body, HEIGHT - p.y, WALL * 0.9), tub(p, RADIUS - WALL, FLOOR, 0.12), WALL * 0.9);
}
static double coffee(Vec p) {
  double r = across(p.x, p.z), wall = RADIUS - WALL, outside = max(r - wall - 0.02, HEIGHT * 0.7 - p.y);
  if (outside > 0.02) return outside;
  return max((p.y - COFFEE - 0.012 * std::exp(-max(0.0, wall - r) / 0.014)) * 0.8, outside);
}
static double nearest(Vec p) { return min(cup(p), coffee(p)); }

static Vec facing(Vec p) {
  const double e = 6e-4;
  Vec a{1, -1, -1}, b{-1, -1, 1}, c{-1, 1, -1}, d{1, 1, 1};
  return unit(a * nearest(p + a * e) + b * nearest(p + b * e) + c * nearest(p + c * e) + d * nearest(p + d * e));
}

// How far a ray goes before it touches the mug, or -1 when it misses.
static double reach(Vec o, Vec d) {
  double in = 0, out = 1e9;
  auto between = [&](double from, double way, double low, double high) {
    if (std::abs(way) < 1e-12) { if (from < low || from > high) out = -1; return; }
    double a = (low - from) / way, b = (high - from) / way;
    in = max(in, min(a, b)); out = min(out, max(a, b));
  };
  between(o.x, d.x, -0.45, 0.78); between(o.y, d.y, 0, HEIGHT + 0.01); between(o.z, d.z, -0.45, 0.45);
  for (int i = 0; i < 160 && in < out; i++) {
    double gap = nearest(o + d * in);
    if (gap < 2e-4) return in;
    in += max(gap * 0.82, 2e-4);
  }
  return -1;
}

// ---- the colors
// Drawn tall, because the desk view flattens it back into a heart.
static Vec latte(Vec p) {
  double right = p.x * toEye.z - p.z * toEye.x, toward = p.x * toEye.x + p.z * toEye.z, r = across(p.x, p.z);
  double x = right / 0.15, y = (0.02 - toward) / 0.18, inside = 1 - across(x, y - 1.15 * std::sqrt(std::abs(x)));
  Vec crema = mix(mix(CREMA, PALE_CREMA, smooth(0.16, 0.32, r)), RIM_CREMA, smooth(0.325, 0.354, r));
  return mix(mix(crema, HEART_GLOW, 0.6 * smooth(-0.22, 0, inside)), MILK, smooth(-0.05, 0.05, inside));
}

// A little less light from the right gives the white mug a soft shaded side.
static double shade(Vec d) { return 1 - 0.35 * smooth(-0.1, 0.75, d.x); }

// ---- the light
static Vec inward(Vec v) { return {v.x * turnCos - v.z * turnSin, v.y, v.x * turnSin + v.z * turnCos}; }
static Vec outward(Vec v) { return {v.x * turnCos + v.z * turnSin, v.y, -v.x * turnSin + v.z * turnCos}; }

// Picks the tilt of one tiny facet of a rough surface, as seen from `v`.
static Vec facet(Vec v, double rough, Random& rnd) {
  Vec h = unit({v.x * rough, v.y * rough, v.z});
  double flat = across(h.x, h.y), r = std::sqrt(rnd()), a = 6.283185307 * rnd(), s = 0.5 * (1 + h.z);
  Vec p = flat > 1e-9 ? Vec{-h.y / flat, h.x / flat, 0} : Vec{1, 0, 0}, q = cross(h, p);
  double x = r * std::cos(a), room = std::sqrt(max(0.0, 1 - x * x)), y = (1 - s) * room + s * r * std::sin(a);
  Vec n = p * x + q * y + h * std::sqrt(max(0.0, 1 - x * x - y * y));
  return unit({n.x * rough, n.y * rough, max(1e-6, n.z)});
}

static Light follow(Vec o, Vec d, Random& rnd) {
  Light result;
  Vec weight{1, 1, 1};
  o = inward(o); d = inward(d);
  for (int bounce = 0; bounce < 24; bounce++) {
    double t = reach(o, d);
    if (t < 0) {
      if (!bounce) { result.through = 1; break; }
      Vec way = outward(d);
      if (d.y >= 0) { result.color = weight * sky(way) * shade(way); break; }
      o = o + d * (-o.y / d.y);
      if (across(o.x, o.z) > 1.4) { result.color = weight * PAGE * shade(way); break; }
      weight = weight * groundColor;
      Vec up = anyWay(rnd); up.y += 1;
      d = unit(up); o.y = 1e-4;
      continue;
    }
    o = o + d * t;
    bool wet = coffee(o) < cup(o);
    Vec n = facing(o), p = unit(cross(std::abs(n.y) < 0.9 ? Vec{0, 1, 0} : Vec{1, 0, 0}, n)), q = cross(n, p);
    Vec from{-dot(d, p), -dot(d, q), max(1e-3, -dot(d, n))};
    double rough = wet ? COFFEE_ROUGHNESS : GLAZE_ROUGHNESS, base = wet ? COFFEE_SHINE : GLAZE_SHINE;
    auto shine = [&](double facing) { return base + (EDGE_SHINE - base) * std::pow(1 - std::clamp(facing, 0.0, 1.0), 5); };
    Vec m = facet(from, rough, rnd);
    double glint = shine(dot(from, m)), chance = std::clamp(glint * 2, 0.15, 0.7);
    if (rnd() < chance) {
      Vec to = m * (2 * dot(from, m)) - from;
      if (to.z <= 0) break;
      double lean = rough * rough * (to.x * to.x + to.y * to.y) / (to.z * to.z);
      weight = weight * (glint / chance * 2 / (1 + std::sqrt(1 + lean)));
      d = unit(p * to.x + q * to.y + n * to.z);
    } else {
      weight = weight * (wet ? latte(o) : CERAMIC) * ((1 - shine(from.z)) / (1 - chance));
      d = unit(n + anyWay(rnd));
    }
    o = o + n * 8e-4;
    double keep = min(1.0, top(weight) * 2);
    if (rnd() >= keep) break;
    weight = weight * (1 / keep);
  }
  return result;
}

int main(int count, char** words) {
  if (count < 2) { std::puts("Say where to save the picture, for example: mug desk.pam"); return 1; }
  const bool phone = count > 2 && std::string(words[2]) == "phone";
  const int samples = count > 3 ? std::atoi(words[3]) : 1000;
  const double turn = phone ? -0.5 : -0.45;
  const Vec eye = phone ? Vec{-1.35, 6.35, 10.55} : Vec{-3.72, 3.9, 11.95};
  turnCos = std::cos(turn); turnSin = std::sin(turn);
  toEye = inward(unit({eye.x, 0, eye.z}));
  cardStrength = 0;
  draw(words[1], {eye, {0.165, 0.555, 0}, 1.24, 1.42, phone ? 280.0 : 400.0, samples}, follow);
}
