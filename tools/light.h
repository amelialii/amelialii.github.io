// The light, the grain cleanup and the picture saving that the drinks share.
#pragma once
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
  double first[7];
  int left = 0;
  double operator()() {
    if (left) return first[--left];
    uint64_t z = (state += 0x9E3779B97F4A7C15ull);
    z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
    z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
    return ((z ^ (z >> 31)) >> 11) * 0x1p-53;
  }
};

// ---- the room
static const Vec PAGE{0.9216, 0.9047, 0.8632};
static const Vec WINDOW = unit({-0.72, 0.45, 0.45});
static Vec behind, groundColor;

// Photographers stand dark cards on both sides of clear objects, just out of
// the picture, so their edges show against a pale background.
static double cardStrength = 0.7;
static double cards(Vec d) {
  double flat = std::hypot(d.x, d.z);
  if (flat < 1e-6) return 1;
  double turn = std::acos(std::clamp((d.x * behind.x + d.z * behind.z) / flat, -1.0, 1.0)) * 180 / M_PI;
  return 1 - cardStrength * smooth(9, 24, turn) * (1 - smooth(50, 78, turn)) * (1 - smooth(0.55, 0.85, d.y));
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

// ---- the picture
struct Light { Vec color; double through = 0; };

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

// Draws what `follow` finds from the eye, on a flat picture that stands at
// `middle` and faces the eye. The desk page places it with the same numbers.
struct View { Vec eye, middle; double wide, high, scale; int samples; };

template <class Follow> static void draw(const char* path, const View& view, Follow follow) {
  const int W = std::lround(view.wide * view.scale), HH = std::lround(view.high * view.scale);
  const Vec ahead = unit(view.middle - view.eye), right = unit(cross(ahead, Vec{0, 1, 0})), up = cross(right, ahead);
  behind = unit({ahead.x, 0, ahead.z});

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
      double through = 0, share = 2.0 / view.samples, start[7];
      for (double& from : start) from = rnd();
      for (int s = 0; s < view.samples / 2; s++) {
        // Even steps for the first choices of each ray leave less grain than chance.
        double step = 1;
        for (int k = 6; k >= 0; k--) { step /= 1.09698155779856; rnd.first[k] = std::fmod(start[k] + s * step, 1.0); }
        rnd.left = 7;
        double u = ((x + rnd()) / W - 0.5) * view.wide, v = (0.5 - (y + rnd()) / HH) * view.high;
        Light light = follow(view.eye, unit(view.middle + right * u + up * v - view.eye), rnd);
        if (!std::isfinite(light.color.x + light.color.y + light.color.z)) continue;
        color = color + light.color * share;
        through += light.through * share;
      }
      float* dot = &half[side][(y * W + x) * 4];
      dot[0] = color.x; dot[1] = color.y; dot[2] = color.z; dot[3] = through;
    }
  });
  save(path, clearGrain(half, W, HH), W, HH);
}
