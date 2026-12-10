// Reference-library extractor for the Quest 2 swipe predictor.
// Usage: open a YouTube watch page, open DevTools Console, paste this whole file, press Enter.
// It downloads <videoId>.json with: metadata, the "Most Replayed" heatmap (100 buckets),
// and the timestamped transcript (from the page's "Show transcript" panel).
// No commenter names or personal data are collected.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const id = new URLSearchParams(location.search).get('v');
  if (!id) return alert('Open a YouTube watch page first.');
  document.querySelector('video')?.pause();

  // 1) Metadata + heatmap, parsed from a fresh copy of the watch page HTML
  const html = await fetch('/watch?v=' + id).then((r) => r.text());
  const pick = (re) => (html.match(re) || [])[1];
  const hm = html.match(/"markerType":"MARKER_TYPE_HEATMAP","markers":(\[.*?\])/);
  const markers = hm ? JSON.parse(hm[1]) : [];
  const heatmap = markers.map((m) => ({
    startSec: +m.startMillis / 1000,
    durSec: +m.durationMillis / 1000,
    intensity: +(+m.intensityScoreNormalized).toFixed(3),
  }));

  // 2) Transcript from the "Show transcript" panel
  const descExpand = document.querySelector('#description-inline-expander #expand, tp-yt-paper-button#expand');
  descExpand?.click();
  await sleep(1200);
  const btn = [...document.querySelectorAll('button')].find((b) =>
    /show transcript/i.test(b.innerText || b.getAttribute('aria-label') || '')
  );
  btn?.click();
  const SEG = 'ytd-transcript-segment-renderer, transcript-segment-view-model';
  let segs = [];
  for (let i = 0; i < 10; i++) {
    await sleep(1000);
    segs = [...document.querySelectorAll(SEG)];
    if (segs.length) break;
  }
  // The panel can load lazily: scroll it until the line count stops growing
  let prev = -1;
  for (let i = 0; i < 30 && segs.length !== prev; i++) {
    prev = segs.length;
    segs[segs.length - 1]?.scrollIntoView({ block: 'end' });
    await sleep(900);
    segs = [...document.querySelectorAll(SEG)];
  }
  const toSec = (t) => t.split(':').reduce((a, x) => a * 60 + +x, 0);
  const transcript = segs
    .map((s) => {
      const txt = s.innerText.replace(/\s+/g, ' ').trim();
      const m = txt.match(/^(\d+(?::\d+)+)\s+(?:[\d\s,]+(?:hours?|minutes?|seconds?)[\s,]*)*(.*)$/i);
      return m ? { t: toSec(m[1]), text: m[2] } : null;
    })
    .filter(Boolean);

  const out = {
    id,
    url: 'https://www.youtube.com/watch?v=' + id,
    title: pick(/<meta name="title" content="([^"]*)"/),
    channel: pick(/"ownerChannelName":"([^"]*)"/),
    lengthSeconds: +pick(/"lengthSeconds":"(\d+)"/),
    viewCount: +pick(/"viewCount":"(\d+)"/),
    heatmap,
    transcript,
    collectedAt: new Date().toISOString(),
  };
  console.log(`heatmap buckets: ${heatmap.length}, transcript lines: ${transcript.length}`);
  if (!heatmap.length) console.warn('No Most Replayed heatmap on this video. Pick another.');
  if (!transcript.length) console.warn('No transcript found. Captions may be off for this video.');
  const lastT = transcript.length ? transcript[transcript.length - 1].t : 0;
  out.transcriptCoverage = out.lengthSeconds ? +(lastT / out.lengthSeconds).toFixed(2) : 0;
  if (out.transcriptCoverage < 0.8)
    console.warn(`Transcript covers only ${Math.round(out.transcriptCoverage * 100)}% of the video. Use only the covered part, or transcribe with Whisper.`);

  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
  a.download = id + '.json';
  a.click();
  return out;
})();
