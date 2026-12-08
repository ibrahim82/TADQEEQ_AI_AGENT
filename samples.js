/* Sample papers written for testing Tadqeeq. They are not real school papers.
   Each has a correct key. "planted" lists deliberate mistakes used by the test bench. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TadqeeqSamples = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var PAPERS = [
    {
      id: "A", title: "Grade 9 Mathematics: Algebra quiz", total: 25,
      outcomes: [
        "Solve linear equations and inequalities in one variable",
        "Find the slope and the equation of a straight line",
        "Factorise and solve quadratic equations",
        "Apply the laws of exponents",
        "Solve a system of two linear equations",
        "Model a real situation with a linear function"
      ],
      items: [
        { n: "1", marks: 1, text: "Solve 3x - 7 = 11.", options: ["4/3", "6", "18", "-6"], key: "B" },
        { n: "2", marks: 1, text: "What is the slope of the line through (2, 3) and (6, 11)?", options: ["1/2", "2", "4", "8"], key: "B" },
        { n: "3", marks: 1, text: "Which of these is a factor of x^2 - 5x + 6?", options: ["x + 2", "x - 1", "x - 3", "x + 6"], key: "C" },
        { n: "4", marks: 1, text: "Simplify (2x^3)(3x^2).", options: ["5x^5", "6x^6", "6x^5", "5x^6"], key: "C" },
        { n: "5", marks: 3, text: "Solve 2(x + 5) = 4x - 6.", key: "x = 8" },
        { n: "6", marks: 3, text: "Solve the system: x + y = 10 and 2x - y = 5.", key: "x = 5, y = 5" },
        { n: "7", marks: 3, text: "Solve x^2 - 7x + 12 = 0.", key: "x = 3 or x = 4" },
        { n: "8", marks: 3, text: "Find the equation of the line with slope -2 that passes through (1, 4). Give your answer in the form y = mx + c.", key: "y = -2x + 6" },
        { n: "9", marks: 3, text: "Solve the inequality 5 - 2x > 11.", key: "x < -3" },
        { n: "10", marks: 6, text: "A taxi charges AED 12 when the trip starts, plus AED 2.50 for each kilometre. (a) Write an expression for the cost C of a trip of d kilometres. (b) Find the cost of a 14 km trip. (c) A trip costs AED 62. How far was it?", key: "(a) C = 12 + 2.5d  (b) AED 47  (c) 20 km" }
      ],
      planted: {
        keys: { "2": "C", "5": "x = 2", "7": "x = -3 or x = -4" },
        total: 30,
        extraOutcome: "Sketch the graph of a quadratic function"
      }
    },
    {
      id: "B", title: "Grade 9 Mathematics: Geometry and measurement quiz", total: 25,
      outcomes: [
        "Use angle properties of triangles and polygons",
        "Apply Pythagoras' theorem and find the distance between two points",
        "Calculate the perimeter and area of plane shapes",
        "Calculate the volume of prisms and cylinders",
        "Use similarity to find unknown lengths"
      ],
      items: [
        { n: "1", marks: 1, text: "What is the sum of the interior angles of a hexagon?", options: ["540 degrees", "720 degrees", "900 degrees", "1080 degrees"], key: "B" },
        { n: "2", marks: 1, text: "A right-angled triangle has shorter sides of 9 cm and 12 cm. How long is the hypotenuse?", options: ["13 cm", "15 cm", "21 cm", "108 cm"], key: "B" },
        { n: "3", marks: 1, text: "Find the area of a circle of radius 7 cm. Use pi = 22/7.", options: ["44 cm^2", "49 cm^2", "154 cm^2", "308 cm^2"], key: "C" },
        { n: "4", marks: 1, text: "What is the volume of a cube with sides of 4 cm?", options: ["12 cm^3", "16 cm^3", "48 cm^3", "64 cm^3"], key: "D" },
        { n: "5", marks: 3, text: "Two angles of a triangle are 47 degrees and 68 degrees. Find the third angle.", key: "65 degrees" },
        { n: "6", marks: 3, text: "A rectangle has a perimeter of 46 cm and a length of 15 cm. Find its width and its area.", key: "Width 8 cm, area 120 cm^2" },
        { n: "7", marks: 3, text: "A cylinder has radius 5 cm and height 12 cm. Find its volume. Leave your answer in terms of pi.", key: "300 pi cm^3" },
        { n: "8", marks: 3, text: "Find the distance between the points A(-2, 1) and B(4, 9).", key: "10 units" },
        { n: "9", marks: 3, text: "Two triangles are similar. Their matching sides are in the ratio 3 : 5. A side of the smaller triangle is 12 cm. Find the matching side of the larger triangle.", key: "20 cm" },
        { n: "10", marks: 6, text: "A swimming pool is a cuboid 25 m long, 10 m wide and 2 m deep. (a) Find its volume in cubic metres. (b) How many litres of water does it hold? (1 cubic metre = 1000 litres) (c) A pump fills the pool at 20 000 litres per hour. How long does it take to fill the empty pool?", key: "(a) 500 m^3  (b) 500 000 litres  (c) 25 hours" }
      ],
      planted: {
        keys: { "2": "A", "7": "60 pi cm^3", "10": "(a) 500 m^3  (b) 500 000 litres  (c) 2.5 hours" },
        marks: { "6": 4 },
        extraOutcome: "Use sine, cosine and tangent in right-angled triangles"
      }
    },
    {
      id: "C", title: "Grade 9 Mathematics: Statistics and probability quiz", total: 25,
      outcomes: [
        "Find the mean, median and mode of a data set",
        "Find the range of a data set",
        "Find the probability of a single event",
        "List outcomes and find the probability of combined events",
        "Use sets or a Venn diagram to solve probability problems"
      ],
      items: [
        { n: "1", marks: 1, text: "What is the mean of 4, 8, 6, 10, 12?", options: ["6", "8", "10", "40"], key: "B" },
        { n: "2", marks: 1, text: "What is the median of 3, 9, 4, 7, 12?", options: ["4", "7", "9", "12"], key: "B" },
        { n: "3", marks: 1, text: "A fair six-sided die is rolled once. What is the probability of a number greater than 4?", options: ["1/6", "1/3", "1/2", "2/3"], key: "B" },
        { n: "4", marks: 1, text: "What is the range of 15, 22, 9, 30, 18?", options: ["9", "15", "21", "30"], key: "C" },
        { n: "5", marks: 3, text: "A bag holds 5 red, 3 blue and 2 green counters. One counter is taken at random. Find the probability that it is not blue.", key: "7/10" },
        { n: "6", marks: 3, text: "Find the mode and the mean of 2, 3, 3, 5, 7, 10.", key: "Mode 3, mean 5" },
        { n: "7", marks: 3, text: "Two fair coins are tossed. Find the probability of exactly one head.", key: "1/2" },
        { n: "8", marks: 3, text: "The mean score of 5 students is 72. A sixth student scores 84. Find the new mean.", key: "74" },
        { n: "9", marks: 3, text: "A spinner has 8 equal sectors numbered 1 to 8. Find the probability that it lands on a prime number.", key: "1/2" },
        { n: "10", marks: 6, text: "In a class of 30 students, 18 play football, 12 play basketball and 5 play both. (a) How many play neither sport? (b) One student is chosen at random. Find the probability that the student plays football only. (c) Find the probability that the student plays at least one of the two sports.", key: "(a) 5  (b) 13/30  (c) 5/6" }
      ],
      planted: {
        keys: { "3": "A", "8": "78", "10": "(a) 0  (b) 13/30  (c) 5/6" },
        total: 20,
        extraOutcome: "Describe the relationship shown in a scatter plot"
      }
    }
  ];

  var LETTERS = ["A", "B", "C", "D", "E", "F"];

  function get(id) { return PAPERS.filter(function (p) { return p.id === id; })[0]; }

  /* Returns the paper as a teacher would paste it: paper text, key text, outcomes text.
     withErrors: apply the planted mistakes. */
  function build(id, withErrors) {
    var p = get(id), pl = withErrors ? p.planted : {};
    var total = pl.total || p.total;
    var paper = [p.title, "Total: " + total + " marks", ""];
    var key = ["Answer key"];
    p.items.forEach(function (it) {
      var marks = (pl.marks && pl.marks[it.n]) || it.marks;
      paper.push(it.n + ". " + it.text + "  [" + marks + (marks === 1 ? " mark]" : " marks]"));
      if (it.options) it.options.forEach(function (o, i) { paper.push("   " + LETTERS[i] + ") " + o); });
      paper.push("");
      key.push(it.n + ". " + ((pl.keys && pl.keys[it.n]) || it.key));
    });
    var outcomes = p.outcomes.slice();
    if (pl.extraOutcome) outcomes.push(pl.extraOutcome);
    return {
      id: p.id, title: p.title, withErrors: !!withErrors,
      paperText: paper.join("\n"), keyText: key.join("\n"), outcomesText: outcomes.join("\n"),
      allNs: p.items.map(function (it) { return it.n; }),
      plantedKeyNs: pl.keys ? Object.keys(pl.keys) : [],
      plantedStructural: (pl.total ? 1 : 0) + (pl.marks ? 1 : 0) + (pl.extraOutcome ? 1 : 0),
      expectTotalFlag: !!(pl.total || pl.marks), expectUncovered: !!pl.extraOutcome
    };
  }

  function benchRuns() {
    var runs = [];
    PAPERS.forEach(function (p) { runs.push(build(p.id, false)); });
    PAPERS.forEach(function (p) { runs.push(build(p.id, true)); });
    return runs;
  }

  return { PAPERS: PAPERS, build: build, benchRuns: benchRuns, get: get };
});
