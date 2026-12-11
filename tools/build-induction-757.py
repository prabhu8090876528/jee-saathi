# Batch 757 — mat-11-04 "Principle of Mathematical Induction" pack builder + answer verifier.
# Every keyed answer is recomputed here from the stem's own numbers; nothing is asserted.
import json, math
from fractions import Fraction as F

Q = []

def q(qid, stem, opts, ans, hint, sol, src, fn):
    Q.append(dict(id=qid, stem=stem, options=opts, answer=ans, hint=hint, solution=sol, source=src, fn=fn))

# ---------- foundation (6) ----------
q('induction-0', 'The sum 1 + 2 + 3 + \u2026 + 10 equals:',
  ['55', '45', '100', '110'], 0,
  'Use n(n + 1)/2 with n = 10.',
  'n(n + 1)/2 = 10 \u00b7 11/2 = 55.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 sum-identity exercise, n = 10 (adapted)',
  lambda: sum(range(1, 11)) == 55)

q('induction-1', 'The sum of the first 7 odd numbers, 1 + 3 + 5 + \u2026 + 13, equals:',
  ['49', '56', '42', '64'], 0,
  'The sum of the first n odd numbers is n\u00b2.',
  'n\u00b2 = 7\u00b2 = 49. Check: 1+3+5+7+9+11+13 = 49.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 odd-number sum exercise, n = 7 (adapted)',
  lambda: sum(2 * k - 1 for k in range(1, 8)) == 49)

q('induction-2', 'The statement 2\u207f > n is proved by induction for all natural numbers n. The base case the proof must check first is:',
  ['n = 1, because 2\u00b9 = 2 > 1', 'n = 2, because 2\u00b2 = 4 > 2', 'n = 10, because 2\u00b9\u2070 = 1024 > 10', 'no base case, because 2\u207f always grows faster than n'], 0,
  'The base case is the smallest value the statement is claimed for.',
  'The claim is for all natural numbers, so the smallest is n = 1, and 2\u00b9 = 2 > 1 is true.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 base-case exercise (adapted)',
  lambda: (2 ** 1 > 1) and all(2 ** n > n for n in range(1, 15)))

q('induction-3', 'For every natural number n, the product n(n + 1)(n + 2) is always divisible by:',
  ['6', '4', '5', '8'], 0,
  'Among three consecutive numbers one is a multiple of 3 and at least one is even.',
  'The product of three consecutive numbers is a multiple of 6. At n = 1 it is 6, which is not a multiple of 4, 5 or 8, so only 6 is forced.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 product of three consecutive numbers, divisibility (adapted)',
  lambda: all(math.prod([n, n + 1, n + 2]) % 6 == 0 for n in range(1, 30))
          and any(math.prod([n, n + 1, n + 2]) % 4 for n in range(1, 30))
          and any(math.prod([n, n + 1, n + 2]) % 5 for n in range(1, 30))
          and any(math.prod([n, n + 1, n + 2]) % 8 for n in range(1, 30)))

q('induction-4', 'The sum 1/(1\u00b72) + 1/(2\u00b73) + 1/(3\u00b74) + 1/(4\u00b75) equals:',
  ['4/5', '3/4', '5/6', '1'], 0,
  'The sum up to n terms is n/(n + 1).',
  'n/(n + 1) with n = 4 gives 4/5. Check: 1/2 + 1/6 + 1/12 + 1/20 = 4/5.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 telescoping sum exercise, n = 4 (adapted)',
  lambda: sum(F(1, k * (k + 1)) for k in range(1, 5)) == F(4, 5))

q('induction-5', 'The sum of the first 6 terms of the AP 3, 5, 7, \u2026 is:',
  ['48', '42', '54', '36'], 0,
  'S\u2099 = n/2 [2a + (n \u2212 1)d] with a = 3, d = 2.',
  'S\u2086 = 6/2 [6 + 5\u00b72] = 3 \u00b7 16 = 48. Check: 3+5+7+9+11+13 = 48.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 AP sum by induction, n = 6 (adapted)',
  lambda: sum(3 + 2 * k for k in range(0, 6)) == 48)

# ---------- extension (9) ----------
q('induction-6', 'The sum 1\u00b2 + 2\u00b2 + 3\u00b2 + \u2026 + 10\u00b2 equals:',
  ['385', '330', '505', '285'], 0,
  'Use n(n + 1)(2n + 1)/6 with n = 10.',
  '10 \u00b7 11 \u00b7 21/6 = 2310/6 = 385.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 sum of squares, n = 10 (adapted)',
  lambda: sum(k * k for k in range(1, 11)) == 385)

q('induction-7', 'The sum 1\u00b3 + 2\u00b3 + 3\u00b3 + 4\u00b3 + 5\u00b3 equals:',
  ['225', '125', '150', '200'], 0,
  'The sum of the first n cubes is [n(n + 1)/2]\u00b2.',
  '[5 \u00b7 6/2]\u00b2 = 15\u00b2 = 225.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 sum of cubes, n = 5 (adapted)',
  lambda: sum(k ** 3 for k in range(1, 6)) == 225)

q('induction-8', 'For every natural number n, 3^(2n + 2) \u2212 8n \u2212 9 is divisible by:',
  ['8', '12', '6', '18'], 0,
  'Work out n = 1 and n = 2 and see which number survives both.',
  'n = 1: 81 \u2212 8 \u2212 9 = 64; n = 2: 729 \u2212 16 \u2212 9 = 704. Both are multiples of 8; 64 is not a multiple of 12, 64 is not a multiple of 6 and 704 is not a multiple of 18.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 divisibility exercise (adapted)',
  lambda: all((3 ** (2 * n + 2) - 8 * n - 9) % 8 == 0 for n in range(1, 9))
          and any((3 ** (2 * n + 2) - 8 * n - 9) % 12 for n in range(1, 9))
          and any((3 ** (2 * n + 2) - 8 * n - 9) % 6 for n in range(1, 9))
          and any((3 ** (2 * n + 2) - 8 * n - 9) % 18 for n in range(1, 9)))

q('induction-9', 'For every natural number n, 11^(n + 2) + 12^(2n + 1) is divisible by:',
  ['133', '121', '144', '11'], 0,
  'Put n = 1 first: 11\u00b3 + 12\u00b3.',
  'n = 1: 1331 + 1728 = 3059 = 133 \u00b7 23. 3059 is not a multiple of 121, 144 or 11.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 divisibility by 133 (adapted)',
  lambda: all((11 ** (n + 2) + 12 ** (2 * n + 1)) % 133 == 0 for n in range(1, 7))
          and all((11 ** (n + 2) + 12 ** (2 * n + 1)) % 121 for n in range(1, 7))
          and all((11 ** (n + 2) + 12 ** (2 * n + 1)) % 144 for n in range(1, 7))
          and all((11 ** (n + 2) + 12 ** (2 * n + 1)) % 11 for n in range(1, 7)))

q('induction-10', 'For every natural number n, 4\u207f \u2212 3n \u2212 1 is divisible by 9. Its value at n = 2 is:',
  ['9', '12', '18', '27'], 0,
  'Substitute n = 2 and subtract carefully.',
  '4\u00b2 \u2212 3\u00b72 \u2212 1 = 16 \u2212 6 \u2212 1 = 9.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 divisibility by 9, value at n = 2 (adapted)',
  lambda: (4 ** 2 - 3 * 2 - 1) == 9 and all((4 ** n - 3 * n - 1) % 9 == 0 for n in range(1, 9)))

q('induction-11', 'For every natural number n, n\u00b3 + (n + 1)\u00b3 + (n + 2)\u00b3 is divisible by:',
  ['9', '4', '8', '12'], 0,
  'Try n = 1 and n = 2 and keep the number that divides both.',
  'n = 1: 1 + 8 + 27 = 36; n = 2: 8 + 27 + 64 = 99. Both are multiples of 9, but 99 is not a multiple of 4, 8 or 12.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 sum of three consecutive cubes (adapted)',
  lambda: all((n ** 3 + (n + 1) ** 3 + (n + 2) ** 3) % 9 == 0 for n in range(1, 20))
          and any((n ** 3 + (n + 1) ** 3 + (n + 2) ** 3) % 4 for n in range(1, 20))
          and any((n ** 3 + (n + 1) ** 3 + (n + 2) ** 3) % 8 for n in range(1, 20))
          and any((n ** 3 + (n + 1) ** 3 + (n + 2) ** 3) % 12 for n in range(1, 20)))

q('induction-12', '2^(3n) \u2212 1 is divisible by 7 for every natural number n. Its value at n = 2 is:',
  ['63', '49', '56', '72'], 0,
  '2^(3\u00b72) = 2\u2076 = 64.',
  '64 \u2212 1 = 63 = 7 \u00b7 9.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 2^(3n) \u2212 1 divisibility, value at n = 2 (adapted)',
  lambda: (2 ** 6 - 1) == 63 and all((2 ** (3 * n) - 1) % 7 == 0 for n in range(1, 10)))

q('induction-13', 'The sum 1\u00b72 + 2\u00b73 + 3\u00b74 + 4\u00b75 + 5\u00b76 equals:',
  ['70', '60', '84', '56'], 0,
  'The sum up to n terms is n(n + 1)(n + 2)/3.',
  '5 \u00b7 6 \u00b7 7/3 = 210/3 = 70. Check: 2 + 6 + 12 + 20 + 30 = 70.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 sum of products of consecutive numbers, n = 5 (adapted)',
  lambda: sum(k * (k + 1) for k in range(1, 6)) == 70)

q('induction-14', 'The sum 1\u00b2 + 3\u00b2 + 5\u00b2 + 7\u00b2 equals:',
  ['84', '64', '98', '100'], 0,
  'Square each odd number and add; or use n(2n \u2212 1)(2n + 1)/3 with n = 4.',
  '4 \u00b7 7 \u00b7 9/3 = 252/3 = 84. Check: 1 + 9 + 25 + 49 = 84.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 sum of squares of odd numbers, n = 4 (adapted)',
  lambda: sum((2 * k - 1) ** 2 for k in range(1, 5)) == 84)

# ---------- JEE-level (6) ----------
q('induction-15', 'The statement 2\u207f > n\u00b2 is proved by induction for all n \u2265 N. The smallest N that works is:',
  ['5', '4', '3', '6'], 0,
  'Check n = 4 and n = 5 separately; at n = 4 the two sides are equal.',
  'n = 4: 16 = 16, not greater, so N cannot be 4. n = 5: 32 > 25 and the gap only grows, so N = 5.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 inequality exercise 2\u207f > n\u00b2 (adapted)',
  lambda: all(2 ** n > n * n for n in range(5, 40)) and not (2 ** 4 > 16) and not (2 ** 3 > 9))

q('induction-16', 'For every natural number n, n\u2075 \u2212 n is always divisible by:',
  ['30', '60', '20', '120'], 0,
  'n\u2075 \u2212 n = n(n\u22121)(n+1)(n\u00b2+1); use n = 2 and n = 6 to test the options.',
  'n = 2 gives 30 and n = 6 gives 7770 = 30 \u00b7 259, so 30 divides both. 7770 is not a multiple of 20, 60 or 120, so those are not forced.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 n\u2075 \u2212 n divisibility (adapted)',
  lambda: all((n ** 5 - n) % 30 == 0 for n in range(1, 40))
          and any((n ** 5 - n) % 60 for n in range(1, 40))
          and any((n ** 5 - n) % 20 for n in range(1, 40))
          and any((n ** 5 - n) % 120 for n in range(1, 40)))

q('induction-17', 'For every natural number n, 6\u207f \u2212 5n \u2212 1 is divisible by 25. Its value at n = 3 is:',
  ['200', '225', '180', '216'], 0,
  '6\u00b3 = 216, then subtract 5\u00b73 and 1.',
  '216 \u2212 15 \u2212 1 = 200 = 25 \u00b7 8.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 divisibility by 25, value at n = 3 (adapted)',
  lambda: (6 ** 3 - 5 * 3 - 1) == 200 and all((6 ** n - 5 * n - 1) % 25 == 0 for n in range(1, 8)))

q('induction-18', 'The sum 1\u00b72 + 2\u00b72\u00b2 + 3\u00b72\u00b3 + \u2026 + n\u00b72\u207f equals (n \u2212 1)2^(n+1) + 2. For n = 4 this sum is:',
  ['98', '82', '66', '114'], 0,
  'Add the four terms directly, or use the formula with n = 4.',
  'Terms: 2, 8, 24, 64. Sum = 98. Formula: 3 \u00b7 32 + 2 = 98.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 arithmetico-geometric sum (adapted)',
  lambda: sum(k * 2 ** k for k in range(1, 5)) == 98
          and all(sum(k * 2 ** k for k in range(1, n + 1)) == (n - 1) * 2 ** (n + 1) + 2 for n in range(1, 10)))

q('induction-19', 'The sum 1/(1\u00b73) + 1/(3\u00b75) + 1/(5\u00b77) + 1/(7\u00b79) equals:',
  ['4/9', '3/7', '5/11', '1/2'], 0,
  'The sum up to n terms is n/(2n + 1).',
  'n/(2n + 1) with n = 4 gives 4/9. Check: 1/3 + 1/15 + 1/35 + 1/63 = 4/9.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 telescoping sum over odd products (adapted)',
  lambda: sum(F(1, (2 * k - 1) * (2 * k + 1)) for k in range(1, 5)) == F(4, 9))

q('induction-20', 'The smallest natural number n for which n! > 2\u207f is:',
  ['4', '3', '5', '2'], 0,
  'Compare n! and 2\u207f at n = 3 and at n = 4.',
  'n = 3: 6 < 8. n = 4: 24 > 16. So the first such n is 4.',
  'NCERT Class 11 Maths, Chapter 4 \u2014 factorial inequality (adapted)',
  lambda: [n for n in range(1, 10) if math.factorial(n) > 2 ** n][0] == 4
          and not (math.factorial(3) > 2 ** 3))

SECTIONS = [
 ['Induction proves a whole family at once',
  'Mathematical induction is not a guess from a few cases. It is a two-step proof that a statement holds for every natural number. Think of falling dominoes: if the first one falls, and every falling one knocks the next, then all of them fall.',
  'The statement 1 + 2 + \u2026 + n = n(n + 1)/2 is claimed for every n. Induction proves all of them without checking any single large n by hand.',
  'Checking n = 1, 2, 3 is not a proof. It only shows the statement survives the first three cases.'],
 ['Step 1: the base case',
  'The base case is the smallest value the statement is claimed for, almost always n = 1. You must show the statement is actually true there. Without it the chain has nothing to start from.',
  'For 2\u207f > n: at n = 1, 2\u00b9 = 2 > 1, so the base case holds.',
  'A missing base case is the most common mistake in exam answers.'],
 ['Step 2: the induction hypothesis',
  'Assume the statement is true for one fixed but arbitrary value n = k, with k \u2265 the base value. This assumption is not circular: you are not assuming what you must prove, you are assuming one case to reach the next.',
  'To prove 1 + 2 + \u2026 + n = n(n + 1)/2 you assume 1 + 2 + \u2026 + k = k(k + 1)/2.',
  'Write "assume true for n = k" explicitly; marks are given for naming the hypothesis.'],
 ['Step 3: the induction step, from k to k + 1',
  'Use the hypothesis to prove the statement for n = k + 1. The usual route is to add the next term to both sides, or to factor the (k + 1) case so that the k case appears inside it.',
  'Adding (k + 1) to the hypothesis gives k(k + 1)/2 + (k + 1) = (k + 1)(k + 2)/2, which is exactly the n = k + 1 statement.',
  'The step must use the hypothesis. A step that re-proves the whole thing from scratch has not used induction.'],
 ['Sums of the first n natural numbers, squares and cubes',
  'Three identities carry most of the questions: 1 + 2 + \u2026 + n = n(n + 1)/2; 1\u00b2 + 2\u00b2 + \u2026 + n\u00b2 = n(n + 1)(2n + 1)/6; 1\u00b3 + 2\u00b3 + \u2026 + n\u00b3 = [n(n + 1)/2]\u00b2.',
  'At n = 5: 15, 55 and 225 respectively.',
  'The cube sum is the square of the natural-number sum, which makes its induction step shorter.'],
 ['Divisibility statements',
  'For "a\u207f \u2212 b is divisible by m", write the (k + 1) case as (the k case) plus a term that is visibly a multiple of m. Then both parts are multiples of m and the sum is too.',
  'For 4\u207f \u2212 3n \u2212 1 divisible by 9: at n = k + 1 you get 4\u00b74\u1d4f \u2212 3k \u2212 4 = 4(4\u1d4f \u2212 3k \u2212 1) + 9k, and both terms are multiples of 9.',
  'Say clearly which part is the hypothesis and which part is the leftover multiple of m.'],
 ['Inequalities',
  'For inequalities the step usually multiplies by a positive quantity and then compares. You must keep the direction of the inequality and you may need a second small check, such as n \u2265 2, for the multiplying factor to be large enough.',
  'To prove 2\u207f > n: assume 2\u1d4f > k. Then 2^(k+1) = 2\u00b72\u1d4f > 2k \u2265 k + 1 for k \u2265 1, so the statement holds at k + 1.',
  'Multiplying an inequality by a negative number flips it; check the sign of the factor every time.'],
 ['Statements that only hold from some point onward',
  'Some statements fail at n = 1 and hold later, for example 2\u207f > n\u00b2, which fails at n = 4. Then the base case must be that later starting value, not 1.',
  'For 2\u207f > n\u00b2 the base case is n = 5, because at n = 4 both sides are 16.',
  'State the range in the claim: "for all n \u2265 5", and use that same range in the hypothesis.'],
 ['Two mistakes that cost marks',
  'The first is proving only the step and forgetting the base case. The second is starting the step from the conclusion, which assumes what you must prove. A third is forgetting to say that the result holds for all n by induction once both steps are done.',
  'A proof that says "assume true for n = k + 1, hence true" has proved nothing, because the last line is the assumption.',
  'End the answer with one line: since the base case holds and the step is valid, the statement holds for all natural numbers by induction.']
]

FORMULAS = [
 ['Sum of the first n natural numbers', '1 + 2 + \u2026 + n = n(n + 1)/2', 'Any sum of consecutive whole numbers starting at 1.', 'none', 'n = 10 gives 55'],
 ['Sum of the first n odd numbers', '1 + 3 + 5 + \u2026 + (2n \u2212 1) = n\u00b2', 'The terms are the odd numbers in order.', 'none', 'n = 7 gives 49'],
 ['Sum of the first n squares', '1\u00b2 + 2\u00b2 + \u2026 + n\u00b2 = n(n + 1)(2n + 1)/6', 'Squares of consecutive natural numbers.', 'none', 'n = 10 gives 385'],
 ['Sum of the first n cubes', '1\u00b3 + 2\u00b3 + \u2026 + n\u00b3 = [n(n + 1)/2]\u00b2', 'Cubes of consecutive natural numbers.', 'none', 'n = 5 gives 225'],
 ['Sum of products of consecutive numbers', '1\u00b72 + 2\u00b73 + \u2026 + n(n + 1) = n(n + 1)(n + 2)/3', 'Each term is k(k + 1).', 'none', 'n = 5 gives 70'],
 ['Sum of squares of odd numbers', '1\u00b2 + 3\u00b2 + \u2026 + (2n \u2212 1)\u00b2 = n(2n \u2212 1)(2n + 1)/3', 'Squares of the first n odd numbers.', 'none', 'n = 4 gives 84'],
 ['Telescoping sum over consecutive products', '1/(1\u00b72) + 1/(2\u00b73) + \u2026 + 1/(n(n + 1)) = n/(n + 1)', 'Denominators are consecutive products.', 'none', 'n = 4 gives 4/5'],
 ['Telescoping sum over odd products', '1/(1\u00b73) + 1/(3\u00b75) + \u2026 + 1/((2n \u2212 1)(2n + 1)) = n/(2n + 1)', 'Denominators are products of consecutive odd numbers.', 'none', 'n = 4 gives 4/9'],
 ['Sum of an AP by induction', 'S\u2099 = n/2 [2a + (n \u2212 1)d]', 'First term a, common difference d.', 'same as the terms', 'a = 3, d = 2, n = 6 gives 48'],
 ['Arithmetico-geometric sum', '1\u00b72 + 2\u00b72\u00b2 + \u2026 + n\u00b72\u207f = (n \u2212 1)2^(n+1) + 2', 'Each term is k\u00b72\u1d4f.', 'none', 'n = 4 gives 98'],
 ['Divisibility: 3^(2n+2) \u2212 8n \u2212 9', '3^(2n + 2) \u2212 8n \u2212 9 is a multiple of 8 for every natural n', 'A divisibility claim, not an equality.', 'none', 'n = 1 gives 64'],
 ['Divisibility: 11^(n+2) + 12^(2n+1)', '11^(n + 2) + 12^(2n + 1) is a multiple of 133 for every natural n', 'A divisibility claim.', 'none', 'n = 1 gives 3059 = 133 \u00b7 23'],
 ['Divisibility: 4\u207f \u2212 3n \u2212 1', '4\u207f \u2212 3n \u2212 1 is a multiple of 9 for every natural n', 'A divisibility claim.', 'none', 'n = 2 gives 9'],
 ['Divisibility: n\u2075 \u2212 n', 'n\u2075 \u2212 n is a multiple of 30 for every natural n', 'A divisibility claim.', 'none', 'n = 2 gives 30'],
 ['Factorial and power inequality', 'n! > 2\u207f for every natural n \u2265 4', 'The base case is n = 4.', 'none', 'n = 4: 24 > 16'],
 ['Power and square inequality', '2\u207f > n\u00b2 for every natural n \u2265 5', 'The base case is n = 5, because n = 4 gives equality.', 'none', 'n = 5: 32 > 25']
]

def verify():
    rows, bad = [], 0
    for e in Q:
        ok = bool(e['fn']())
        struct = (len(e['options']) == 4 and isinstance(e['answer'], int) and 0 <= e['answer'] <= 3
                  and e['hint'].strip() and e['solution'].strip() and e['source'].strip())
        good = ok and struct
        if not good: bad += 1
        rows.append((e['id'], 'recompute+structure', 'PASS' if good else 'FAIL', e['options'][e['answer']]))
    stems = [e['stem'] for e in Q]
    dup = len(stems) - len(set(stems))
    return rows, bad, dup

rows, bad, dup = verify()
for r in rows: print('%-14s %-20s %s  key=%s' % r)
print('questions=%d sections=%d formulas=%d duplicateStems=%d failures=%d'
      % (len(Q), len(SECTIONS), len(FORMULAS), dup, bad))

pack = {
 'id': 'induction', 'subject': 'Maths', 'code': 'M04',
 'title': 'Principle of Mathematical Induction',
 'subtitle': 'DRAFT ONLY \u2014 not in the app, not adopted, not reviewed by a teacher.',
 'status': 'DRAFT \u2014 content for review, not loaded by the app',
 'scope': 'NTA 2026 Class 11 Maths chapter: the two steps of induction, the base case and the induction hypothesis, sum identities, divisibility statements, inequalities, and statements that only hold from some n onward. Nothing beyond NCERT Class 11 Chapter 4.',
 'g': None,
 'shape': {'sections': '[title, body, example, note]', 'formulas': '[name, formula, when, units, worked use]',
           'questions': '[stem, [four options], answer index (0-based), hint, solution, source]'},
 'sections': SECTIONS, 'formulas': FORMULAS,
 'questions': [[e['stem'], e['options'], e['answer'], e['hint'], e['solution'], e['source']] for e in Q],
}
json.dump(pack, open('data/pack-induction-757.json', 'w'), ensure_ascii=False, indent=1)
print('written data/pack-induction-757.json')
assert bad == 0 and dup == 0 and len(Q) == 21 and len(SECTIONS) == 9 and len(FORMULAS) == 16
