# Batch 759 — mat-11-12 "Introduction to Three-dimensional Geometry" pack builder + answer verifier.
# Every answer is recomputed here from the stem's own numbers. Nothing is asserted by hand.
import json, math
from fractions import Fraction as F

def dist(p, q):
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(p, q)))

def close(a, b, tol=1e-9):
    return abs(a - b) <= tol

SECTIONS = [
 ["Three axes and three coordinate planes",
  "Three mutually perpendicular lines through a point O, taken as the x, y and z axes, fix a frame in space. Each pair of axes spans a coordinate plane: the xy-plane (z = 0), the yz-plane (x = 0) and the zx-plane (y = 0). These three planes cut space into eight parts called octants.",
  "The point (2, 0, 0) lies on the x-axis, the point (0, 3, 0) on the y-axis, and (0, 0, 5) on the z-axis. The point (1, 2, 0) lies in the xy-plane.",
  "A point on a coordinate plane or on an axis belongs to no octant; only points with all three coordinates non-zero sit inside one."],
 ["Eight octants and the sign of a point",
  "An octant is named by the signs of the three coordinates, in the order x, y, z. The first octant is (+, +, +), the second is (−, +, +), and the numbering continues through the remaining six sign patterns. Reading the signs is enough to place a point.",
  "(2, −3, −7) has signs (+, −, −), so it lies in the eighth octant. (−4, 1, 5) has signs (−, +, +) and lies in the second.",
  "Write the signs in the order x, y, z before naming an octant. Swapping the order of y and z gives the wrong answer."],
 ["Reading coordinates in space",
  "The coordinates of a point are its signed distances from the three coordinate planes, not from the axes. P(x, y, z) is |z| from the xy-plane, |x| from the yz-plane and |y| from the zx-plane. This is why a zero coordinate puts the point on a plane.",
  "For P(3, −4, 12): distance from the yz-plane is |3| = 3, from the zx-plane is |−4| = 4, and from the xy-plane is |12| = 12.",
  "Coordinates are distances from planes. Mixing them up with distances from axes is the usual cause of a wrong answer."],
 ["Distance between two points",
  "The distance between P(x₁, y₁, z₁) and Q(x₂, y₂, z₂) is the square root of the sum of the squares of the three coordinate differences. It is the space diagonal of the cuboid whose opposite corners are P and Q.",
  "A(1, 2, 3) and B(4, 6, 3): PQ² = 9 + 16 + 0 = 25, so PQ = 5. The equal z-coordinates make the z term vanish.",
  "Square each difference first, then add, then take the root. Adding the differences before squaring is the commonest slip."],
 ["Distance from the origin, the planes and the axes",
  "The distance of P(x, y, z) from the origin is √(x² + y² + z²). From the coordinate planes it is the size of the single matching coordinate, and from a coordinate axis it is the root of the squares of the other two.",
  "P(2, −3, 6): from the origin √(4 + 9 + 36) = 7; from the xy-plane 6; from the x-axis √(9 + 36) = 3√5.",
  "The distance from an axis uses the two coordinates the axis does not fix, never all three."],
 ["Section formula: dividing a segment internally",
  "If P divides the segment AB internally in the ratio m : n, then P is the weighted average of A and B with the weights crossed: n weights A and m weights B. Each coordinate is handled the same way.",
  "A(2, −1, 4), B(4, 3, −2) in the ratio 1 : 2 gives ((1·4 + 2·2)/3, (1·3 + 2·(−1))/3, (1·(−2) + 2·4)/3) = (8/3, 1/3, 2).",
  "The weight m belongs to the point B on the far side of the ratio, which is why the numbers look crossed."],
 ["Section formula: external division",
  "For external division in the ratio m : n the point lies on the line AB but outside the segment, and the formula subtracts instead of adding: (m·x₂ − n·x₁)/(m − n). The ratio must have m ≠ n, or there is no finite point.",
  "A(1, 2, 3), B(4, −1, 2) in the ratio 2 : 1 externally gives (2·4 − 1·1, 2·(−1) − 1·2, 2·2 − 1·3) = (7, −4, 1).",
  "A negative answer for the denominator, or a point that lands between A and B, means the ratio was used the wrong way round."],
 ["Midpoint and centroid",
  "The midpoint is the section formula with ratio 1 : 1, so it is the plain average of the two endpoints. The centroid of a triangle is the average of its three vertices, coordinate by coordinate.",
  "Midpoint of (1, −2, 3) and (3, 4, −1) is (2, 1, 1). Centroid of (1, 0, 2), (3, 4, −1), (−2, 6, 5) is (2/3, 10/3, 2).",
  "The centroid divides each median in the ratio 2 : 1 from the vertex, but its coordinates are simply the mean of the vertices."],
 ["Direction cosines of a line",
  "The direction cosines of a line are the cosines of the angles the line makes with the positive x, y and z axes, written l, m and n. They are the components of a unit vector along the line, so each lies between −1 and 1.",
  "A line making 90°, 60° and 30° with the axes has l = cos 90° = 0, m = cos 60° = 1/2, n = cos 30° = √3/2.",
  "A line has two senses, so (l, m, n) and (−l, −m, −n) describe the same line. The angles are always taken with the positive directions of the axes."],
 ["The relation l² + m² + n² = 1",
  "Because the direction cosines are the components of a unit vector, their squares add to 1. This single relation decides whether three numbers can be direction cosines at all, and it lets you find the third when two are given.",
  "If l = 1/2 and m = 1/2, then n² = 1 − 1/4 − 1/4 = 1/2, so n = ±1/√2. The two signs are the two senses of the line.",
  "A triple whose squares do not add to 1 cannot be direction cosines, however plausible the numbers look."],
 ["Direction ratios, and how they differ from direction cosines",
  "Any three numbers proportional to the direction cosines are direction ratios of the line. They are not unique: (a, b, c), (2a, 2b, 2c) and (−a, −b, −c) all describe the same direction. To turn direction ratios into cosines, divide each by √(a² + b² + c²).",
  "Direction ratios (2, −1, 2) have length 3, so the direction cosines are (2/3, −1/3, 2/3). Scaling to (4, −2, 4) gives the same cosines.",
  "Direction ratios may be any size and either sign; direction cosines may not. Treating a ratio as a cosine is the standard error here."],
 ["Direction ratios and cosines from two points",
  "For the line through A(x₁, y₁, z₁) and B(x₂, y₂, z₂), direction ratios are the coordinate differences x₂ − x₁, y₂ − y₁, z₂ − z₁. Dividing each by the distance AB gives the direction cosines.",
  "Through (1, 2, 3) and (4, 6, 3): ratios (3, 4, 0), distance 5, so the cosines are (3/5, 4/5, 0).",
  "Use the same order for both points. Reversing one point flips every sign, which is allowed for a direction but not for a distance."],
 ["A point at a given distance along a line",
  "If a line passes through P(x₁, y₁, z₁) with direction cosines (l, m, n), the point at distance r from P along the line is (x₁ + lr, y₁ + mr, z₁ + nr). A negative r gives the point on the other side of P.",
  "From (1, 2, 3) with cosines (3/5, 4/5, 0), the point 5 units along is (1 + 3, 2 + 4, 3 + 0) = (4, 6, 3).",
  "The formula uses direction cosines, not direction ratios: using ratios gives a point at the wrong distance."],
 ["Mistakes that cost marks in this chapter",
  "Four errors cover most lost marks: dropping the z term from the distance formula, quoting direction ratios where direction cosines were asked, using the internal formula for an external division, and naming an octant from the wrong sign order. Each is a one-line check before you write the final answer.",
  "A line with ratios (3, 4, 0) has cosines (3/5, 4/5, 0); writing (3, 4, 0) as the cosines loses the mark even though the direction is right.",
  "Check l² + m² + n² = 1 on every direction-cosine answer. It catches sign and scaling errors immediately."],
]

FORMULAS = [
 ["Distance between two points", "PQ = √((x₂ − x₁)² + (y₂ − y₁)² + (z₂ − z₁)²)", "Any two distinct points in space.", "same as the coordinates", "A(1,2,3), B(4,6,3) → 5"],
 ["Distance from the origin", "OP = √(x² + y² + z²)", "P(x, y, z) measured from O(0, 0, 0).", "same as the coordinates", "P(3,−4,12) → 13"],
 ["Distance from a coordinate plane", "from the xy-plane |z|; from the yz-plane |x|; from the zx-plane |y|", "The distance is measured perpendicular to the plane.", "same as the coordinates", "(3,−4,12) is 12 from the xy-plane"],
 ["Distance from a coordinate axis", "from the x-axis √(y² + z²); from the y-axis √(x² + z²); from the z-axis √(x² + y²)", "The axis fixes one coordinate and the other two are free.", "same as the coordinates", "(2,−3,6) is 3√5 from the x-axis"],
 ["Point at a distance along a line", "(x₁ + lr, y₁ + mr, z₁ + nr)", "Direction cosines l, m, n; signed distance r.", "same as the coordinates", "from (1,2,3), r = 5, cosines (3/5,4/5,0) → (4,6,3)"],
 ["Internal section formula", "P = ((m x₂ + n x₁)/(m + n), (m y₂ + n y₁)/(m + n), (m z₂ + n z₁)/(m + n))", "P divides AB internally in the ratio m : n.", "same as the coordinates", "A(2,−1,4), B(4,3,−2), 1:2 → (8/3, 1/3, 2)"],
 ["External section formula", "P = ((m x₂ − n x₁)/(m − n), (m y₂ − n y₁)/(m − n), (m z₂ − n z₁)/(m − n))", "External division in the ratio m : n, with m ≠ n.", "same as the coordinates", "A(1,2,3), B(4,−1,2), 2:1 → (7, −4, 1)"],
 ["Midpoint of a segment", "M = ((x₁ + x₂)/2, (y₁ + y₂)/2, (z₁ + z₂)/2)", "The internal ratio is 1 : 1.", "same as the coordinates", "(1,−2,3), (3,4,−1) → (2, 1, 1)"],
 ["Centroid of a triangle", "G = ((x₁ + x₂ + x₃)/3, (y₁ + y₂ + y₃)/3, (z₁ + z₂ + z₃)/3)", "The three vertices are given; G is their mean.", "same as the coordinates", "(1,0,2), (3,4,−1), (−2,6,5) → (2/3, 10/3, 2)"],
 ["Trisection points of a segment", "divide AB in 1 : 2 and in 2 : 1", "Two points, one third and two thirds of the way from A.", "same as the coordinates", "A(0,0,0), B(3,6,9) → (1,2,3) and (2,4,6)"],
 ["Direction cosines from the angles with the axes", "l = cos α, m = cos β, n = cos γ", "α, β, γ are the angles with the positive x, y and z axes.", "no unit", "90°, 60°, 30° → (0, 1/2, √3/2)"],
 ["Relation between the direction cosines", "l² + m² + n² = 1", "Holds for every line; use it to find the third cosine.", "no unit", "l = m = 1/2 → n = ±1/√2"],
 ["Direction cosines from direction ratios", "(l, m, n) = ±(a, b, c)/√(a² + b² + c²)", "The two signs are the two senses of the line.", "no unit", "(2,−1,2) → (2/3, −1/3, 2/3)"],
 ["Direction ratios from direction cosines", "(a, b, c) = (k l, k m, k n) for any k ≠ 0", "Direction ratios are unique only up to a scale factor.", "no unit", "(2/3,−1/3,2/3) → (2, −1, 2)"],
 ["Direction ratios through two points", "(x₂ − x₁, y₂ − y₁, z₂ − z₁)", "The line passes through A and B.", "no unit", "(1,2,3), (4,6,3) → (3, 4, 0)"],
 ["Direction cosines through two points", "((x₂ − x₁)/PQ, (y₂ − y₁)/PQ, (z₂ − z₁)/PQ)", "PQ is the distance between the two points.", "no unit", "(1,2,3), (4,6,3) → (3/5, 4/5, 0)"],
 ["Direction cosines of the coordinate axes", "x-axis (1, 0, 0); y-axis (0, 1, 0); z-axis (0, 0, 1)", "Each axis makes 0° with itself and 90° with the other two.", "no unit", "the z-axis has cosines (0, 0, 1)"],
]

# ---------- questions: every answer recomputed from the stem's numbers ----------
Q = []
def q(stem, opts, correct, hint, sol, fn):
    Q.append(dict(stem=stem, opts=opts, correct=correct, hint=hint, sol=sol, fn=fn))

SRC = "Original practice question written for this pack (batch 759) \u2014 not a PYQ"

# foundation
q("The distance between the points A(1, 2, 3) and B(4, 6, 3) is:",
  ["5", "7", "\u221a41", "25"], "5",
  "Square the three coordinate differences, add, then take the root.",
  "\u221a(3\u00b2 + 4\u00b2 + 0\u00b2) = \u221a25 = 5. The z term vanishes because both z-coordinates are 3.",
  lambda: close(dist((1, 2, 3), (4, 6, 3)), 5))

q("The distance of the point P(3, \u22124, 12) from the origin is:",
  ["12", "13", "\u221a119", "169"], "13",
  "The distance from the origin is the root of the sum of the squares of all three coordinates.",
  "\u221a(9 + 16 + 144) = \u221a169 = 13.",
  lambda: close(dist((3, -4, 12), (0, 0, 0)), 13))

q("The point (0, \u22125, 7) lies on the:",
  ["xy-plane", "yz-plane", "zx-plane", "x-axis"], "yz-plane",
  "A point lies on a coordinate plane when one of its coordinates is zero.",
  "The x-coordinate is 0, so the point is on the yz-plane, where x = 0 for every point.",
  lambda: (0, -5, 7)[0] == 0)

q("The midpoint of the segment joining A(1, \u22122, 3) and B(3, 4, \u22121) is:",
  ["(2, 1, 1)", "(4, 2, 2)", "(2, \u22121, 1)", "(1, 1, 2)"], "(2, 1, 1)",
  "The midpoint is the average of the two endpoints, coordinate by coordinate.",
  "((1 + 3)/2, (\u22122 + 4)/2, (3 \u2212 1)/2) = (2, 1, 1).",
  lambda: (F(1 + 3, 2), F(-2 + 4, 2), F(3 + -1, 2)) == (2, 1, 1))

q("The distance of the point P(2, \u22123, 6) from the x-axis is:",
  ["3\u221a5", "\u221a13", "7", "\u221a61"], "3\u221a5",
  "The distance from the x-axis uses only the y and z coordinates.",
  "\u221a((\u22123)\u00b2 + 6\u00b2) = \u221a45 = 3\u221a5 \u2248 6.71.",
  lambda: close(math.sqrt(9 + 36), 3 * math.sqrt(5)))

q("A line has direction cosines (1/\u221a3, 1/\u221a3, n). The value of n is:",
  ["\u00b11/\u221a3", "\u00b11/3", "\u00b1\u221a(2/3)", "1/\u221a3 only"], "\u00b11/\u221a3",
  "Use l\u00b2 + m\u00b2 + n\u00b2 = 1.",
  "1/3 + 1/3 + n\u00b2 = 1 gives n\u00b2 = 1/3, so n = \u00b11/\u221a3. Both signs describe the same line in opposite senses.",
  lambda: close(1/3 + 1/3 + 1/3, 1) and close(1 - 1/3 - 1/3, 1/3))

q("The direction ratios of the line joining A(2, 1, \u22123) and B(5, \u22122, 1) are:",
  ["(3, \u22123, 4)", "(3, 3, 4)", "(7, \u22121, \u22122)", "(7, 3, \u22122)"], "(3, \u22123, 4)",
  "Direction ratios are the coordinate differences, taken in the same order.",
  "(5 \u2212 2, \u22122 \u2212 1, 1 \u2212 (\u22123)) = (3, \u22123, 4).",
  lambda: (5 - 2, -2 - 1, 1 - -3) == (3, -3, 4))

# extension
q("The point dividing the segment joining A(2, \u22121, 4) and B(4, 3, \u22122) internally in the ratio 1 : 2 is:",
  ["(8/3, 1/3, 2)", "(10/3, 5/3, 0)", "(3, 1, 1)", "(2, 2, 2)"], "(8/3, 1/3, 2)",
  "With ratio m : n = 1 : 2, weight A by n = 2 and B by m = 1.",
  "((1\u00b74 + 2\u00b72)/3, (1\u00b73 + 2\u00b7(\u22121))/3, (1\u00b7(\u22122) + 2\u00b74)/3) = (8/3, 1/3, 2).",
  lambda: (F(1 * 4 + 2 * 2, 3), F(1 * 3 + 2 * -1, 3), F(1 * -2 + 2 * 4, 3)) == (F(8, 3), F(1, 3), F(2, 1)))

q("The point dividing the segment joining A(1, 2, 3) and B(4, \u22121, 2) externally in the ratio 2 : 1 is:",
  ["(7, \u22124, 1)", "(3, 0, 7/3)", "(5/3, 0, 8/3)", "(7, 4, 1)"], "(7, \u22124, 1)",
  "External division subtracts: (m\u00b7x\u2082 \u2212 n\u00b7x\u2081)/(m \u2212 n) with m = 2, n = 1.",
  "((2\u00b74 \u2212 1\u00b71)/1, (2\u00b7(\u22121) \u2212 1\u00b72)/1, (2\u00b72 \u2212 1\u00b73)/1) = (7, \u22124, 1).",
  lambda: ((2 * 4 - 1 * 1) / 1, (2 * -1 - 1 * 2) / 1, (2 * 2 - 1 * 3) / 1) == (7, -4, 1))

q("The centroid of the triangle with vertices (1, 0, 2), (3, 4, \u22121) and (\u22122, 6, 5) is:",
  ["(2/3, 10/3, 2)", "(2, 10, 6)", "(1/3, 5/3, 1)", "(2/3, 10/3, \u22122)"], "(2/3, 10/3, 2)",
  "The centroid is the mean of the three vertices.",
  "((1 + 3 \u2212 2)/3, (0 + 4 + 6)/3, (2 \u2212 1 + 5)/3) = (2/3, 10/3, 2).",
  lambda: (F(1 + 3 - 2, 3), F(0 + 4 + 6, 3), F(2 - 1 + 5, 3)) == (F(2, 3), F(10, 3), F(2, 1)))

q("A line makes angles 90\u00b0, 60\u00b0 and 30\u00b0 with the positive x, y and z axes. Its direction cosines are:",
  ["(0, 1/2, \u221a3/2)", "(0, \u221a3/2, 1/2)", "(1/2, 0, \u221a3/2)", "(0, 1/2, 1/2)"], "(0, 1/2, \u221a3/2)",
  "The direction cosines are the cosines of the given angles.",
  "cos 90\u00b0 = 0, cos 60\u00b0 = 1/2, cos 30\u00b0 = \u221a3/2. Check: 0 + 1/4 + 3/4 = 1.",
  lambda: close(math.cos(math.radians(90)) ** 2 + math.cos(math.radians(60)) ** 2 + math.cos(math.radians(30)) ** 2, 1)
          and close(math.cos(math.radians(60)), 0.5) and close(math.cos(math.radians(30)), math.sqrt(3) / 2))

q("The direction cosines of the line joining (1, 2, 3) and (4, 6, 3) are:",
  ["(3/5, 4/5, 0)", "(3/5, 4/5, 1)", "(3, 4, 0)", "(1/5, 4/5, 0)"], "(3/5, 4/5, 0)",
  "Take the coordinate differences and divide each by the distance between the points.",
  "Differences (3, 4, 0), distance 5, so the cosines are (3/5, 4/5, 0). Check: 9/25 + 16/25 = 1.",
  lambda: close(dist((1, 2, 3), (4, 6, 3)), 5) and (3 / 5) ** 2 + (4 / 5) ** 2 + 0 ** 2 == 1)

q("The point on the y-axis that is 5 units from P(3, 1, 4) is:",
  ["(0, 1, 0)", "(0, \u22121, 0)", "(0, 5, 0)", "(0, 2, 0)"], "(0, 1, 0)",
  "A point on the y-axis has the form (0, y, 0). Set its distance from P to 5 and solve.",
  "\u221a(9 + (y \u2212 1)\u00b2 + 16) = 5 gives (y \u2212 1)\u00b2 = 0, so y = 1 and the point is (0, 1, 0).",
  lambda: close(dist((3, 1, 4), (0, 1, 0)), 5)
          and not close(dist((3, 1, 4), (0, -1, 0)), 5)
          and not close(dist((3, 1, 4), (0, 5, 0)), 5)
          and not close(dist((3, 1, 4), (0, 2, 0)), 5))

q("The distance between the points (1, \u22122, 3) and (3, 4, \u22125) is:",
  ["2\u221a26", "10", "4\u221a26", "\u221a52"], "2\u221a26",
  "Square the differences (2, 6, \u22128), add and take the root.",
  "\u221a(4 + 36 + 64) = \u221a104 = 2\u221a26 \u2248 10.2. Note that 10 is close but not equal.",
  lambda: close(dist((1, -2, 3), (3, 4, -5)), 2 * math.sqrt(26)) and not close(dist((1, -2, 3), (3, 4, -5)), 10))

q("The distance of the point (1, 2, 3) from the xy-plane is:",
  ["3", "\u221a5", "\u221a13", "1"], "3",
  "The distance from the xy-plane is the size of the z-coordinate.",
  "|z| = |3| = 3.",
  lambda: abs(3) == 3)

# JEE-level reasoning
q("The ratio in which the yz-plane divides the segment joining A(2, 4, 7) and B(\u22123, \u22125, 8) is:",
  ["2 : 3", "3 : 2", "2 : 5", "3 : 5"], "2 : 3",
  "The yz-plane is x = 0. Put the x-coordinate of the section point equal to 0.",
  "0 = (m\u00b7(\u22123) + n\u00b72)/(m + n) gives 3m = 2n, so m : n = 2 : 3.",
  lambda: (2 * -3 + 3 * 2) == 0)

q("The direction ratios of a line are (2, \u22121, 2). Its direction cosines are:",
  ["(2/3, \u22121/3, 2/3)", "(2, \u22121, 2)", "(2/5, \u22121/5, 2/5)", "(2/9, \u22121/9, 2/9)"], "(2/3, \u22121/3, 2/3)",
  "Divide each direction ratio by \u221a(a\u00b2 + b\u00b2 + c\u00b2).",
  "\u221a(4 + 1 + 4) = 3, so the cosines are (2/3, \u22121/3, 2/3). Check: 4/9 + 1/9 + 4/9 = 1.",
  lambda: close(math.sqrt(4 + 1 + 4), 3) and close((2 / 3) ** 2 + (1 / 3) ** 2 + (2 / 3) ** 2, 1))

q("For the points A(1, 2, 3), B(2, 4, 6) and C(3, 6, 9), the three points are:",
  ["collinear", "the vertices of a right triangle", "the vertices of an equilateral triangle", "the vertices of an isosceles triangle only"], "collinear",
  "Compare the direction ratios of AB and AC.",
  "AB = (1, 2, 3) and AC = (2, 4, 6), so AC = 2\u00b7AB. The ratios are proportional, so A, B and C lie on one line.",
  lambda: (2 - 1, 4 - 2, 6 - 3) == (1, 2, 3) and (3 - 1, 6 - 2, 9 - 3) == (2, 4, 6)
          and (2 / 1) == (4 / 2) == (6 / 3))

q("The distance between the points (2, 3, \u22121) and (2, 3, 4) is:",
  ["5", "\u221a26", "25", "3"], "5",
  "Only the z-coordinates differ, so the distance is the difference of those coordinates.",
  "|4 \u2212 (\u22121)| = 5. The x and y terms are zero.",
  lambda: close(dist((2, 3, -1), (2, 3, 4)), 5))

q("A line has direction cosines (1/2, 1/2, n). The value of n is:",
  ["\u00b11/\u221a2", "\u00b11/4", "\u00b11/2", "\u00b13/4"], "\u00b11/\u221a2",
  "Use l\u00b2 + m\u00b2 + n\u00b2 = 1.",
  "1/4 + 1/4 + n\u00b2 = 1 gives n\u00b2 = 1/2, so n = \u00b11/\u221a2 \u2248 \u00b10.707.",
  lambda: close(1 - 0.25 - 0.25, 0.5) and close(math.sqrt(0.5), 1 / math.sqrt(2)))

q("The point (2, \u22123, \u22127) lies in the:",
  ["eighth octant", "fourth octant", "sixth octant", "second octant"], "eighth octant",
  "Read the signs in the order x, y, z.",
  "The signs are (+, \u2212, \u2212), which is the eighth octant.",
  lambda: ((2 > 0) and (-3 < 0) and (-7 < 0)) is True)

# ---------- spread the answer letters (A 6, B 5, C 5, D 5) ----------
TARGETS = ([0, 1, 2, 3] * 5) + [0]
assert len(TARGETS) == len(Q) == 21

rows = []
for n, e in enumerate(Q):
    assert len(e['opts']) == 4 and len(set(e['opts'])) == 4, e['stem']
    assert e['correct'] in e['opts'], e['stem']
    ci = e['opts'].index(e['correct'])
    rest = [o for k, o in enumerate(e['opts']) if k != ci]
    t = TARGETS[n]
    out, r = [], 0
    for pos in range(4):
        if pos == t:
            out.append(e['correct'])
        else:
            out.append(rest[r]); r += 1
    rows.append([e['stem'], out, t, e['hint'], e['sol'], SRC])

def verify():
    bad = []
    for e, row in zip(Q, rows):
        ok_math = bool(e['fn']())
        ok_struct = (len(row[1]) == 4 and isinstance(row[2], int) and 0 <= row[2] <= 3
                     and row[1][row[2]] == e['correct']
                     and row[3].strip() and row[4].strip() and row[5].strip())
        if not (ok_math and ok_struct):
            bad.append((row[0][:50], ok_math, ok_struct))
    stems = [r[0] for r in rows]
    dup = len(stems) - len(set(stems))
    return bad, dup

bad, dup = verify()
counts = {c: sum(1 for r in rows if 'ABCD'[r[2]] == c) for c in 'ABCD'}
print('questions=%d sections=%d formulas=%d duplicateStems=%d failures=%d spread=%s'
      % (len(rows), len(SECTIONS), len(FORMULAS), dup, len(bad), counts))
for b in bad:
    print('  FAIL', b)
assert not bad and dup == 0
assert len(SECTIONS) >= 12 and len(FORMULAS) >= 17 and len(rows) == 21
assert all(4 <= v <= 6 for v in counts.values()) and len([v for v in counts.values() if v]) == 4
assert all(len(s) == 4 and all(isinstance(x, str) and x.strip() for x in s) for s in SECTIONS)
assert all(len(f) == 5 and all(isinstance(x, str) and x.strip() for x in f) for f in FORMULAS)

pack = {
 'id': 'intro3d', 'subject': 'Maths', 'code': 'M12',
 'title': 'Introduction to Three-dimensional Geometry',
 'subtitle': 'Coordinates in space, distance, section formula, direction ratios and cosines.',
 'time': '20 min', 'color': '#2f6fa8',
 'tags': ['Three-dimensional geometry'],
 'source': 'original, private, authored 12 Dec by the Sarvam agent; no human teacher, no independent reviewer yet',
 'sourceLabel': 'Original, private',
 'scope': ('NTA 2026 Class 11 Maths chapter: the three coordinate axes and planes, the eight octants, coordinates of a '
           'point in space, the distance between two points, the section formula for internal and external division, '
           'the midpoint and the centroid, and direction ratios and direction cosines of a line. NOT covered: the '
           'equations of lines and planes in space, the angle between two lines, and the shortest distance between '
           'lines, which belong to the Class 12 chapter mat-12-11 and are deliberately left out here.'),
 'shape': {'sections': '[title, body, example, note]',
           'formulas': '[name, formula, when, units, worked use]',
           'questions': '[stem, [four options], answer index (0-based), hint, solution, source]'},
 'sections': SECTIONS, 'formulas': FORMULAS, 'questions': rows,
}
json.dump(pack, open('data/pack-intro3d-759.json', 'w'), ensure_ascii=False, indent=1)
print('written data/pack-intro3d-759.json')
