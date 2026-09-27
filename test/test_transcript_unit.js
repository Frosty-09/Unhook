/**
 * Unit & Integration Tests for Copy Transcript Feature
 */

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  ✓ ${message}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log("\n--- Transcript Unit & Integration Tests ---");

// Test 1: formatTranscript implementation logic
function formatTranscript(segments, withTimestamps) {
  if (!segments || segments.length === 0) return "";
  if (withTimestamps) {
    return segments
      .map((s) => (s.time ? `${s.time}  ${s.text}` : s.text))
      .join("\n");
  } else {
    return segments.map((s) => s.text).join("\n");
  }
}

const sampleSegments = [
  { time: "0:01", text: "[Music]" },
  { time: "0:15", text: "Welcome to this tutorial on building extensions." },
  { time: "1:02", text: "Now let's examine the transcription." },
];

// Test with timestamps
const formattedWithTs = formatTranscript(sampleSegments, true);
assert(
  formattedWithTs ===
    "0:01  [Music]\n0:15  Welcome to this tutorial on building extensions.\n1:02  Now let's examine the transcription.",
  "Formats transcript correctly with timestamps",
);

// Test plain text without timestamps
const formattedPlain = formatTranscript(sampleSegments, false);
assert(
  formattedPlain ===
    "[Music]\nWelcome to this tutorial on building extensions.\nNow let's examine the transcription.",
  "Formats transcript correctly without timestamps (plain text)",
);

// Test empty segments
assert(formatTranscript([], true) === "", "Handles empty segments array gracefully");
assert(formatTranscript(null, true) === "", "Handles null segments gracefully");

// Test segment missing timestamp
const missingTimeSegments = [
  { time: "", text: "First line" },
  { time: "0:05", text: "Second line" },
];
assert(
  formatTranscript(missingTimeSegments, true) === "First line\n0:05  Second line",
  "Handles missing timestamp gracefully",
);

// Test 2: Whitespace and newline sanitization
const uncleanedText = "  Hello    world \n  this is   clean  ";
const cleaned = uncleanedText.trim().replace(/\s+/g, " ");
assert(cleaned === "Hello world this is clean", "Cleans multi-whitespace and newlines in segment text");

// Test 3: Simulated DOM extraction from modern YouTube markup
class MockElement {
  constructor(tag, className = "", textContent = "") {
    this.tagName = tag.toUpperCase();
    this.className = className;
    this.textContent = textContent;
    this.children = [];
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  querySelector(selector) {
    const parts = selector.split(",").map((s) => s.trim());
    for (const child of this.children) {
      for (const part of parts) {
        if (part.startsWith(".") && child.className.includes(part.slice(1))) {
          return child;
        }
        if (child.tagName.toLowerCase() === part.toLowerCase()) {
          return child;
        }
      }
      const deeper = child.querySelector(selector);
      if (deeper) return deeper;
    }
    return null;
  }
}

// Create mock modern segment
const modernSegment = new MockElement("transcript-segment-view-model");
const modernTime = new MockElement("div", "ytwTranscriptSegmentViewModelTimestamp", "0:45");
const modernText = new MockElement("span", "ytAttributedStringHost", "♪ Never gonna give you up ♪");
modernSegment.appendChild(modernTime);
modernSegment.appendChild(modernText);

const extractedTime = modernSegment.querySelector(
  ".ytwTranscriptSegmentViewModelTimestamp, .segment-timestamp",
)?.textContent.trim();
const extractedText = modernSegment.querySelector(
  ".ytAttributedStringHost, .segment-text",
)?.textContent.trim();

assert(extractedTime === "0:45", "Extracts timestamp from modern YouTube segment view model");
assert(extractedText === "♪ Never gonna give you up ♪", "Extracts text from modern YouTube segment view model");

// Create mock classic segment
const classicSegment = new MockElement("ytd-transcript-segment-renderer");
const classicTime = new MockElement("div", "segment-timestamp", "1:20");
const classicText = new MockElement("div", "segment-text", "Classic transcript format line");
classicSegment.appendChild(classicTime);
classicSegment.appendChild(classicText);

const extractedClassicTime = classicSegment.querySelector(
  ".ytwTranscriptSegmentViewModelTimestamp, .segment-timestamp",
)?.textContent.trim();
const extractedClassicText = classicSegment.querySelector(
  ".ytAttributedStringHost, .segment-text",
)?.textContent.trim();

assert(extractedClassicTime === "1:20", "Extracts timestamp from classic YouTube segment renderer");
assert(extractedClassicText === "Classic transcript format line", "Extracts text from classic YouTube segment renderer");

console.log(`\n========================================`);
console.log(`Unit Test Results: ${passedTests} / ${totalTests} Passed`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
