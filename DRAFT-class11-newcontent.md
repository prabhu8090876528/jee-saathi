# DRAFT — new content for the three partial Class 11 chapters

Ye draft hai. PACKS me kuch nahi daala, koi pin ya PACK_PIN nahi chhua, candidate.html nahi badla. Ye owner
ke review ke liye hai; PACKS me tab jayega jab PACK_PIN ka jawab aaye.

Counts PLAN-class11-gaps.md se: **5 sections, 12 formula cards, 24 questions.**

Har numeric answer khud calculate kiya gaya hai aur solution me poora working likha hai. Har question ke
chaar options me sirf ek sahi hai, aur kisi question me do options ki value same nahi hai.

---

## mat-11-10 — Straight Lines

### SECTION: The general form and the normal form

**Subtopics:** General form of the equation of a line | Normal form of the equation of a line

**Body**

Every line in a plane can be written as Ax + By + C = 0, where A and B are not both zero; this is the general
form, and every other form of a line can be rearranged into it. From the general form the slope is −A/B when
B is not zero, the x-intercept is −C/A when A is not zero, and the y-intercept is −C/B when B is not zero. The
normal form writes the same line as x cos α + y sin α = p, where p is the perpendicular distance from the
origin to the line and α is the angle that perpendicular makes with the positive x-axis. To reach the normal
form, divide the general form by √(A² + B²) and choose the sign so that p comes out positive. The normal form
is the natural one whenever a problem talks about the distance from the origin or about the foot of the
perpendicular.

**Worked example**

Write 3x + 4y − 10 = 0 in normal form. Here √(A² + B²) = √(9 + 16) = 5, so dividing every term by 5 gives
(3/5)x + (4/5)y = 2. Comparing with x cos α + y sin α = p, p = 2 and cos α = 3/5, sin α = 4/5, so α is the
angle whose cosine is 3/5. The perpendicular from the origin meets the line at a distance of 2 units.

**Trap**

Dividing by √(A² + B²) without fixing the sign can leave p negative. The normal form needs p ≥ 0, so when C is
positive in the general form, divide by the negative root instead. A negative p is not a shorter distance; it
means the normal points the other way.

**Recall question**

Why must p be non-negative in the normal form, and what do you divide the general form by to get there?

---

### SECTION: A family of lines through an intersection point

**Subtopics:** Family of lines through the point of intersection of two lines

**Body**

Two lines that meet at a single point P define a whole family of lines: every line through P can be written as
(A₁x + B₁y + C₁) + λ(A₂x + B₂y + C₂) = 0 for some real number λ. The reason is that any point lying on both of
the original lines makes both brackets zero, so it satisfies the combined equation whatever λ is; and as λ
changes, the combined equation sweeps every line through P except the second one itself, which appears only in
the limit. This is useful when a question fixes one extra condition — passing through a given point, having a
given slope, or making a given angle — because that condition pins down λ. The same idea works with any two
members of the family, not only with the two starting lines.

**Worked example**

The lines x + y − 3 = 0 and 2x − y = 0 meet where x + y = 3 and y = 2x, so 3x = 3, x = 1 and y = 2. Take the
family (x + y − 3) + λ(2x − y) = 0 and ask which member passes through (1, 1). Substituting gives
(1 + 1 − 3) + λ(2 − 1) = −1 + λ = 0, so λ = 1, and the member is (x + y − 3) + (2x − y) = 0, that is
3x − 3 = 0, the vertical line x = 1.

**Trap**

λ = 0 gives the first line of the family, so a question whose answer is the second line has no finite λ. If
the substitution makes the bracket on the second line zero while the first is not, the wanted line is the
second one and you should say so instead of hunting for a λ that does not exist.

**Recall question**

Why does every point of intersection of the two starting lines satisfy the family equation for every λ?

---

### CARDS — mat-11-10

| # | subtopic | title | expression | condition | unit | example |
|---|---|---|---|---|---|---|
| 1 | General form | General form of a line | Ax + By + C = 0 | A and B not both zero | no unit | 3x + 4y − 12 = 0 has slope −3/4 |
| 2 | General form | Slope from the general form | m = −A/B | B ≠ 0 | no unit | 2x − 3y + 6 = 0 gives m = 2/3 |
| 3 | Normal form | Normal form of a line | x cos α + y sin α = p | p ≥ 0, α from the positive x-axis | no unit | 3x + 4y − 10 = 0 becomes (3/5)x + (4/5)y = 2 |
| 4 | Family of lines | A family through an intersection | (A₁x + B₁y + C₁) + λ(A₂x + B₂y + C₂) = 0 | the two lines meet at one point | no unit | through (1,1) for x + y − 3 = 0 and 2x − y = 0 gives λ = 1 |

### QUESTIONS — mat-11-10

**Q1.** subtopic: Normal form — The distance of the line 3x + 4y − 12 = 0 from the origin is:

- A. 2.4
- B. 2
- C. 3
- D. 4

**Key:** A (index 0)
**Clue:** Distance from the origin in general form is |C| / √(A² + B²).
**Solution:** The perpendicular distance from the origin to Ax + By + C = 0 is |C| / √(A² + B²). Here
|−12| / √(9 + 16) = 12/5 = 2.4, so the answer is 2.4.

**Q2.** subtopic: General form — The slope of the line 2x − 3y + 6 = 0 is:

- A. −2/3
- B. 2/3
- C. 3/2
- D. −3/2

**Key:** B (index 1)
**Clue:** From Ax + By + C = 0 the slope is −A/B.
**Solution:** With A = 2 and B = −3, the slope is −A/B = −2/(−3) = 2/3, so the answer is 2/3.

**Q3.** subtopic: Normal form — The normal form of x + y = 2 has p equal to:

- A. 2
- B. 1
- C. √2
- D. 2√2

**Key:** C (index 2)
**Clue:** Divide by √(1² + 1²) = √2.
**Solution:** Dividing x + y = 2 by √2 gives x/√2 + y/√2 = 2/√2, so p = 2/√2 = √2, and the answer is √2.

**Q4.** subtopic: General form — The x-intercept of 5x + 2y = 10 is:

- A. 5
- B. 10
- C. 2.5
- D. 2

**Key:** D (index 3)
**Clue:** Put y = 0 and solve for x.
**Solution:** Setting y = 0 in 5x + 2y = 10 gives 5x = 10, so x = 2, and the x-intercept is 2.

**Q5.** subtopic: Family of lines — For the family (x + y − 3) + λ(2x − y) = 0, the member through (1, 1) has λ equal to:

- A. −1
- B. 1
- C. 2
- D. 0

**Key:** B (index 1)
**Clue:** Substitute (1, 1) into the family equation.
**Solution:** Substituting x = 1, y = 1 gives (1 + 1 − 3) + λ(2 − 1) = −1 + λ. Setting this to zero gives
λ = 1, so the answer is 1.

**Q6.** subtopic: General form — The distance of the point (1, 2) from the line 3x + 4y − 5 = 0 is:

- A. 1.2
- B. 1
- C. 2
- D. 3

**Key:** A (index 0)
**Clue:** Use |Ax₀ + By₀ + C| / √(A² + B²).
**Solution:** The distance is |3(1) + 4(2) − 5| / √(9 + 16) = |3 + 8 − 5| / 5 = 6/5 = 1.2, so the answer is 1.2.

**Q7.** subtopic: General form — The lines 2x + 3y = 5 and 4x + 6y = 7 are:

- A. perpendicular
- B. coincident
- C. parallel
- D. intersecting at exactly one point

**Key:** C (index 2)
**Clue:** Compare the ratio A₁/A₂ with B₁/B₂ and then with C₁/C₂.
**Solution:** Here 2/4 = 3/6 = 1/2 but 5/7 ≠ 1/2. Equal ratios for A and B with an unequal ratio for C is the
condition for parallel lines, so the answer is parallel.

**Q8.** subtopic: Normal form — In the normal form of 3x + 4y = 10, the value of p is:

- A. 10
- B. 5
- C. 2.5
- D. 2

**Key:** D (index 3)
**Clue:** Divide through by √(A² + B²) = 5.
**Solution:** Dividing 3x + 4y = 10 by 5 gives (3/5)x + (4/5)y = 2, so p = 2 and the answer is 2.

---

## mat-11-13 — Limits and Derivatives

### SECTION: Reading a limit off a graph

**Subtopics:** Graphs of simple functions

**Body**

A limit describes where the curve is heading, not what the function is worth at the point. To read a limit off
a graph at x = a, walk along the curve from the left and note the height it approaches, then walk in from the
right and do the same. If both approaches settle at the same height L, the limit is L, whether or not the
curve actually has a point there. A hole in the curve changes nothing: the limit still exists and still equals
the height of the hole. A jump changes everything: if the left approach settles at one height and the right at
another, the limit does not exist, because a limit has to be a single number. A vertical asymptote is a third
case — the curve runs off the picture, so there is no finite limit, though the one-sided behaviour can still
be described as growing without bound.

**Worked example**

A curve is drawn with a hole at x = 2: from both sides the curve comes down to a height of 4 at x = 2, but the
point (2, 4) itself is missing and the function is not defined there. Reading from the left, the height
approaches 4; reading from the right, it also approaches 4. Both one-sided limits agree, so the limit as x
tends to 2 is 4 even though f(2) does not exist.

**Trap**

Do not read f(a) when the question asks for the limit at a. A graph can have a solid dot at (2, 5) and still
approach 4 from both sides — the limit is 4, and the dot is irrelevant to it. The two questions "what is the
limit" and "what is the value" have different answers here.

**Recall question**

A graph jumps from a height of 0 to a height of 1 at x = 1. What is the limit there, and why?

---

### CARDS — mat-11-13

| # | subtopic | title | expression | condition | unit | example |
|---|---|---|---|---|---|---|
| 1 | Graphs of simple functions | A limit read from a graph | lim f(x) = L as x → a | the curve approaches L from both sides | no unit | a curve with a hole at x = 2 approaching height 4 has limit 4 |
| 2 | Graphs of simple functions | One-sided limits on a graph | lim x→a⁻ f(x) and lim x→a⁺ f(x) | read the left and the right approach separately | no unit | left approach 3 and right approach 5 at x = 1 means no limit there |
| 3 | Graphs of simple functions | No limit at a jump | the limit does not exist | the two one-sided limits differ | no unit | a jump from 0 to 1 at x = 1 has no limit |

### QUESTIONS — mat-11-13

**Q1.** subtopic: Graphs of simple functions — A curve approaches a height of 3 from both sides at x = 2, and the graph has a solid dot at (2, 5). The limit as x tends to 2 is:

- A. 5
- B. does not exist
- C. 3
- D. 0

**Key:** C (index 2)
**Clue:** The limit reads the approach, not the dot.
**Solution:** From the left the height approaches 3 and from the right it also approaches 3, so both one-sided
limits agree and the limit is 3. The dot at (2, 5) gives f(2) = 5, which is a different question. The answer
is 3.

**Q2.** subtopic: Graphs of simple functions — At x = 0 a curve approaches −1 from the left and 1 from the right. The limit as x tends to 0 is:

- A. does not exist
- B. 0
- C. 1
- D. −1

**Key:** A (index 0)
**Clue:** Compare the two one-sided limits.
**Solution:** The left approach settles at −1 and the right approach settles at 1. A limit must be a single
number, and these two differ, so the limit does not exist. The answer is does not exist.

**Q3.** subtopic: Graphs of simple functions — The graph of y = 2x + 1 is a straight line. The limit as x tends to 1 is:

- A. 1
- B. 3
- C. 2
- D. 5

**Key:** B (index 1)
**Clue:** Read the height of the line at x = 1.
**Solution:** On the line y = 2x + 1 the height at x = 1 is 2(1) + 1 = 3. The line is continuous, so the
approach from either side settles at the same height, and the limit is 3.

**Q4.** subtopic: Graphs of simple functions — A curve has a hole at x = 2 where the height would be 4, and f(2) is not defined. The limit as x tends to 2 is:

- A. 0
- B. does not exist
- C. 2
- D. 4

**Key:** D (index 3)
**Clue:** A hole does not stop the curve approaching its height.
**Solution:** From both sides the curve comes down to a height of 4, so both one-sided limits equal 4 and the
limit is 4. The missing point means f(2) does not exist, but that does not affect the limit. The answer is 4.

**Q5.** subtopic: Graphs of simple functions — A graph is flat at height 5 on both sides of x = 1, and f(1) = 0. The limit as x tends to 1 is:

- A. 0
- B. does not exist
- C. 5
- D. 1

**Key:** C (index 2)
**Clue:** Read the height the curve approaches, not the isolated value.
**Solution:** Both the left and the right approach settle at a height of 5, so the limit is 5. The value
f(1) = 0 is a single point and does not change the approach. The answer is 5.

**Q6.** subtopic: Graphs of simple functions — As x grows without bound, a curve settles down towards a height of 0. The limit as x tends to infinity is:

- A. infinity
- B. 0
- C. 1
- D. does not exist

**Key:** B (index 1)
**Clue:** The question asks where the curve settles, not how far x goes.
**Solution:** The curve approaches a height of 0 as x grows, and it stays close to 0 from then on, so the limit
is 0. It is x that grows without bound, not the height of the curve. The answer is 0.

---

## mat-11-15 — Probability

### SECTION: Variance of a random variable

**Subtopics:** Variance of a random variable

**Body**

The mean of a random variable says where its values sit on average, and the variance says how far they spread
around that mean. For a discrete random variable taking values x with probabilities P(x), the variance is
Var(X) = Σ x² P(x) − (E(X))², which is the average of the squares minus the square of the average. Every term
in the first sum is a square multiplied by a probability, so it is never negative, and the subtraction can
never make the result negative either — the variance of a real random variable is always zero or more. A
variance of zero means the variable never moves from its mean. The square root of the variance is the standard
deviation, which comes back to the same units as the values themselves. Multiplying a variable by a constant
multiplies its variance by the square of that constant.

**Worked example**

A random variable X takes the values 0, 1 and 2 with probabilities 0.2, 0.5 and 0.3. The mean is
E(X) = 0(0.2) + 1(0.5) + 2(0.3) = 0 + 0.5 + 0.6 = 1.1. The average of the squares is
E(X²) = 0(0.2) + 1(0.5) + 4(0.3) = 0 + 0.5 + 1.2 = 1.7. So the variance is 1.7 − (1.1)² = 1.7 − 1.21 = 0.49,
and the standard deviation is √0.49 = 0.7.

**Trap**

Subtracting the square of the mean from the mean of the squares is not the same as squaring the difference of
the means. A common slip is to compute E(X²) and forget to subtract (E(X))², which gives 1.7 here instead of
0.49. The other slip is to take the standard deviation as the variance — 0.49 is the variance and 0.7 is the
standard deviation.

**Recall question**

A random variable has variance 0.25. What is its standard deviation, and what does a variance of zero tell you?

---

### SECTION: Bernoulli trials and the binomial distribution

**Subtopics:** Bernoulli trials with the binomial distribution

**Body**

A Bernoulli trial is an experiment with exactly two outcomes, called success and failure, where the
probability of success p stays the same on every repetition and the repetitions do not affect one another. Run
n such trials and count the successes: the count is a random variable with the binomial distribution, and the
probability of exactly r successes is C(n, r) p^r q^(n−r), where q = 1 − p. The binomial coefficient counts
the orders in which the r successes can fall among the n trials, p^r is the chance of those successes and
q^(n−r) is the chance of the remaining failures. The mean of the count is np and its variance is npq, both of
which grow with n. The distribution is named after Jacob Bernoulli, and it is the standard model for a fixed
number of independent yes-or-no trials.

**Worked example**

A biased coin lands heads with probability 0.4 and is tossed 5 times. The chance of exactly 2 heads is
C(5, 2) × (0.4)² × (0.6)³. Now C(5, 2) = 10, (0.4)² = 0.16 and (0.6)³ = 0.216, so the probability is
10 × 0.16 × 0.216 = 0.3456. The mean number of heads is np = 5 × 0.4 = 2, and the variance is
npq = 5 × 0.4 × 0.6 = 1.2.

**Trap**

Forgetting the binomial coefficient is the usual mistake: (0.4)² × (0.6)³ = 0.03456 is the probability of one
particular order of two heads and three tails, not of two heads in any order. There are 10 such orders, and
each of them counts. The other slip is to use p for the failures — q is 1 − p.

**Recall question**

In 10 Bernoulli trials with p = 0.3, what are the mean and the variance of the number of successes?

---

### CARDS — mat-11-15

| # | subtopic | title | expression | condition | unit | example |
|---|---|---|---|---|---|---|
| 1 | Variance of a random variable | Variance from the probabilities | Var(X) = Σ x² P(x) − μ² | Σ P(x) = 1 | no unit | 0, 1, 2 with 0.2, 0.5, 0.3 gives Var = 0.49 |
| 2 | Variance of a random variable | Variance by the mean of squares | Var(X) = E(X²) − (E(X))² | E(X²) = Σ x² P(x) | no unit | E(X²) = 1.7 and E(X) = 1.1 give Var = 0.49 |
| 3 | Variance of a random variable | Standard deviation | σ = √Var(X) | Var(X) ≥ 0 | no unit | Var = 0.25 gives σ = 0.5 |
| 4 | Bernoulli trials with the binomial distribution | Binomial probability | P(r) = C(n, r) p^r q^(n−r) | n trials, success probability p, q = 1 − p | no unit | n = 5, p = 0.4, r = 2 gives 0.3456 |
| 5 | Bernoulli trials with the binomial distribution | Mean and variance of a binomial | mean = np, variance = npq | independent Bernoulli trials | no unit | n = 10, p = 0.3 gives mean 3 and variance 2.1 |

### QUESTIONS — mat-11-15

**Q1.** subtopic: Variance of a random variable — X takes 0, 1, 2 with probabilities 0.2, 0.5, 0.3. E(X) is:

- A. 1.1
- B. 1
- C. 1.2
- D. 0.5

**Key:** A (index 0)
**Clue:** Multiply each value by its probability and add.
**Solution:** E(X) = 0(0.2) + 1(0.5) + 2(0.3) = 0 + 0.5 + 0.6 = 1.1, so the answer is 1.1.

**Q2.** subtopic: Variance of a random variable — X takes 0, 1, 2 with probabilities 0.2, 0.5 and 0.3. Var(X) is:

- A. 0.7
- B. 1.7
- C. 1.21
- D. 0.49

**Key:** D (index 3)
**Clue:** Var(X) = E(X²) − (E(X))².
**Solution:** E(X²) = 0(0.2) + 1(0.5) + 4(0.3) = 1.7 and E(X) = 1.1, so
Var(X) = 1.7 − 1.21 = 0.49. The answer is 0.49.

**Q3.** subtopic: Variance of a random variable — X takes 1 and 2 with probabilities 0.4 and 0.6. Var(X) is:

- A. 0.48
- B. 2.8
- C. 0.24
- D. 1.6

**Key:** C (index 2)
**Clue:** Find E(X) first, then E(X²).
**Solution:** E(X) = 1(0.4) + 2(0.6) = 1.6 and E(X²) = 1(0.4) + 4(0.6) = 2.8, so
Var(X) = 2.8 − 2.56 = 0.24. The answer is 0.24.

**Q4.** subtopic: Variance of a random variable — A random variable has variance 0.25. Its standard deviation is:

- A. 0.25
- B. 0.5
- C. 0.0625
- D. 5

**Key:** B (index 1)
**Clue:** The standard deviation is the square root of the variance.
**Solution:** σ = √0.25 = 0.5, so the answer is 0.5.

**Q5.** subtopic: Variance of a random variable — X takes 0 and 1 with probabilities 0.3 and 0.7. Var(X) is:

- A. 0.21
- B. 0.7
- C. 0.49
- D. 0.3

**Key:** A (index 0)
**Clue:** E(X) = 0.7, then subtract its square from E(X²).
**Solution:** E(X) = 0(0.3) + 1(0.7) = 0.7 and E(X²) = 0(0.3) + 1(0.7) = 0.7, so
Var(X) = 0.7 − 0.49 = 0.21. The answer is 0.21.

**Q6.** subtopic: Variance of a random variable — If Var(X) = 4, then Var(2X) is:

- A. 8
- B. 4
- C. 2
- D. 16

**Key:** D (index 3)
**Clue:** Var(aX) = a² Var(X).
**Solution:** Scaling by 2 multiplies the variance by 2² = 4, so Var(2X) = 4 × 4 = 16. The answer is 16.

**Q7.** subtopic: Bernoulli trials with the binomial distribution — A coin lands heads with probability 0.4 and is tossed 5 times. The probability of exactly 2 heads is:

- A. 0.2304
- B. 0.16
- C. 0.3456
- D. 0.6

**Key:** C (index 2)
**Clue:** C(5, 2) × (0.4)² × (0.6)³.
**Solution:** C(5, 2) = 10, (0.4)² = 0.16 and (0.6)³ = 0.216, so the probability is
10 × 0.16 × 0.216 = 0.3456. The answer is 0.3456.

**Q8.** subtopic: Bernoulli trials with the binomial distribution — A fair coin is tossed 4 times. The probability of exactly 2 heads is:

- A. 0.25
- B. 0.375
- C. 0.5
- D. 0.625

**Key:** B (index 1)
**Clue:** C(4, 2) × (0.5)² × (0.5)².
**Solution:** C(4, 2) = 6 and (0.5)⁴ = 0.0625, so the probability is 6 × 0.0625 = 0.375. The answer is 0.375.

**Q9.** subtopic: Bernoulli trials with the binomial distribution — In 10 Bernoulli trials with p = 0.3, the mean number of successes is:

- A. 3
- B. 0.3
- C. 7
- D. 2.1

**Key:** A (index 0)
**Clue:** The mean of a binomial count is np.
**Solution:** The mean is np = 10 × 0.3 = 3, so the answer is 3.

**Q10.** subtopic: Bernoulli trials with the binomial distribution — In 10 Bernoulli trials with p = 0.3, the variance of the number of successes is:

- A. 3
- B. 0.21
- C. 7
- D. 2.1

**Key:** D (index 3)
**Clue:** The variance of a binomial count is npq with q = 1 − p.
**Solution:** q = 1 − 0.3 = 0.7, so the variance is npq = 10 × 0.3 × 0.7 = 2.1. The answer is 2.1.

---

## Totals

| chapter | sections | cards | questions |
|---|---|---|---|
| mat-11-10 Straight Lines | 2 | 4 | 8 |
| mat-11-13 Limits and Derivatives | 1 | 3 | 6 |
| mat-11-15 Probability | 2 | 5 | 10 |
| **total** | **5** | **12** | **24** |

Ye plan ke totals se match karta hai. PACKS me kuch nahi daala gaya.
