// A made-up week, used only when the page is opened without a Sprite behind it.
const at = (now, days, hour, minute = 12) => { const d = new Date(now - days * 864e5); d.setUTCHours(hour, minute, 0, 0); return Math.min(d.getTime(), now - 6e4); };
const e = (id, kind, repo, text, when) => ({ id: `sample-${id}`, kind, repo, text, at: when, url: '' });
export function sampleVisits(now) {
  return [
    { now: now - 6 * 864e5, events: [e(1, 'repo', 'pocket-synth', 'pocket-synth', at(now, 7, 15)), e(2, 'commit', 'pocket-synth', 'temporary fix, do not ship', at(now, 7, 2)), e(3, 'commit', 'pocket-synth', 'add knobs', at(now, 7, 16))] },
    { now: now - 4 * 864e5, events: [e(4, 'commit', 'pocket-synth', 'why is it louder at night', at(now, 5, 3, 41)), e(5, 'commit', 'soup-tracker', 'fix soup counter crash', at(now, 5, 18)), e(6, 'star', 'tiny-kiln', 'tiny-kiln', at(now, 5, 19)), e(7, 'commit', 'soup-tracker', 'rename bowl to vessel', at(now, 5, 20)), e(8, 'commit', 'soup-tracker', 'rename vessel to bowl', at(now, 5, 21))] },
    { now: now - 2 * 864e5, events: [e(9, 'commit', 'soup-tracker', 'hotfix: prod is on fire', at(now, 3, 14)), e(10, 'commit', 'soup-tracker', 'revert "hotfix: prod is on fire"', at(now, 3, 15)), e(11, 'issue', 'pocket-synth', 'Cat keeps winning', at(now, 3, 17))] },
    { now, events: [e(12, 'release', 'soup-tracker', 'Soup Tracker 1.0', at(now, 1, 17)), e(13, 'merge', 'pocket-synth', 'Quieter after midnight', at(now, 1, 18))] },
  ];
}
