import { describe, expect, it } from 'bun:test';

import { build_html } from './composition';
import { group_paragraphs, paragraphs_to_plain_text, parse_post_html, resolve_aspect_ratio } from './postContent';

describe('parse_post_html', () => {
  it('separates photos from text and keeps alt text and dimensions', () => {
    const { media, paragraphs } = parse_post_html(
      '<p>🤘 Pumpkins on parade.</p>\n<img src="https://cdn.uploads.micro.blog/2509/img.jpg" width="600" height="450" alt="Pumpkins">',
    );

    expect(media).toEqual([
      { url: 'https://cdn.uploads.micro.blog/2509/img.jpg', video_url: null, alt: 'Pumpkins', width: 600, height: 450 },
    ]);
    expect(paragraphs).toEqual([[{ text: '🤘 Pumpkins on parade.', href: null, bold: false, italic: false }]]);
  });

  it('turns emoji images into their alt text instead of photos', () => {
    const { media, paragraphs } = parse_post_html(
      '<p>Hello <img src="https://micro.blog/images/core/emoji/sun.png" alt="☀️"> world</p>',
    );

    expect(media).toEqual([]);
    expect(paragraphs[0].map(span => span.text).join('')).toBe('Hello ☀️ world');
  });

  it('expands mini thumbnails to the original image', () => {
    const { media } = parse_post_html(
      '<img src="https://micro.blog/photos/50/https%3A%2F%2Fexample.com%2Fphoto.jpg">',
    );

    expect(media[0].url).toBe('https://example.com/photo.jpg');
  });

  it('restores original URLs from a Sunlit gallery without decoding escapes inside the URLs', () => {
    const locations = {
      a: { url: 'https://example.com/photos/one%2Ftwo.jpg' },
      b: { url: 'https://example.com/photos/three.jpg' },
    };
    const section = { text: 'Walk', media: [{ id: 'a', alt: 'Bridge' }, { id: 'b', alt: 'Shore' }] };
    const html = build_html([section, { text: 'End', media: [] }], locations);
    const { media } = parse_post_html(html);

    expect(media.map(item => item.url)).toEqual([locations.a.url, locations.b.url]);
    expect(media.map(item => item.alt)).toEqual(['Bridge', 'Shore']);
  });

  it('leaves unrelated thumbnails alone', () => {
    const url = 'https://cdn.micro.blog/photos/200/filename.jpg';
    const { media } = parse_post_html(`<a href="https://other.example"><img src="${url}"></a>`);
    expect(media[0].url).toBe(url);
  });

  it('uses the poster as the image for videos', () => {
    const { media } = parse_post_html(
      '<video src="https://example.com/clip.mp4" poster="https://example.com/poster.jpg" width="640" height="360"></video>',
    );

    expect(media).toEqual([
      {
        url: 'https://example.com/poster.jpg',
        video_url: 'https://example.com/clip.mp4',
        alt: '',
        width: 640,
        height: 360,
      },
    ]);
  });

  it('keeps links, emphasis and paragraph breaks', () => {
    const { paragraphs } = parse_post_html(
      '<p>Hi <a href="https://micro.blog/manton">@manton</a>, <strong>great</strong> shot.</p><p>Second<br>line &amp; more</p>',
    );

    expect(paragraphs).toEqual([
      [
        { text: 'Hi ', href: null, bold: false, italic: false },
        { text: '@manton', href: 'https://micro.blog/manton', bold: false, italic: false },
        { text: ', ', href: null, bold: false, italic: false },
        { text: 'great', href: null, bold: true, italic: false },
        { text: ' shot.', href: null, bold: false, italic: false },
      ],
      [{ text: 'Second', href: null, bold: false, italic: false }],
      [{ text: 'line & more', href: null, bold: false, italic: false }],
    ]);
  });
});

describe('block quotes', () => {
  it('indents only the quoted paragraphs and keeps links, emphasis, and plain text', () => {
    const { paragraphs } = parse_post_html(
      '<p>Before</p>\n<blockquote cite="https://example.com"><p>From <a href="https://example.com"><em>here</em></a>.</p>' +
      '<p>Another <strong>line</strong>.</p></blockquote>\n<p>After</p>',
    );
    const groups = group_paragraphs(paragraphs);

    expect(groups.map(group => group.quote?.depth)).toEqual([undefined, 1, undefined]);
    expect(groups[1].paragraphs).toHaveLength(2);
    expect(groups[1].paragraphs[0][1]).toMatchObject({ text: 'here', href: 'https://example.com', italic: true });
    expect(groups[1].paragraphs[1][1]).toMatchObject({ text: 'line', bold: true });
    expect(paragraphs_to_plain_text(paragraphs)).toBe('Before\n\nFrom here.\n\nAnother line.\n\nAfter');
  });

  it('keeps separate quotes distinct and ignores an empty quote', () => {
    const { paragraphs } = parse_post_html(
      '<blockquote>One<br>Two</blockquote><blockquote> </blockquote><blockquote>Three</blockquote>',
    );
    const groups = group_paragraphs(paragraphs);

    expect(groups.map(group => paragraphs_to_plain_text(group.paragraphs))).toEqual(['One\n\nTwo', 'Three']);
    expect(groups.map(group => group.quote.depth)).toEqual([1, 1]);
  });

  it('returns to the outer indentation after a nested quote', () => {
    const { paragraphs } = parse_post_html('Intro<blockquote>Outer<blockquote>Inner</blockquote>Outer</blockquote>End');
    const groups = group_paragraphs(paragraphs);

    expect(groups.map(group => group.quote?.depth)).toEqual([undefined, 1, 2, 1, undefined]);
  });
});

describe('resolve_aspect_ratio', () => {
  it('uses the tallest photo', () => {
    expect(resolve_aspect_ratio([{ width: 600, height: 400 }, { width: 400, height: 600 }])).toBe(1.5);
  });

  it('prefers the default photo when it is taller', () => {
    expect(resolve_aspect_ratio([{ width: 600, height: 300 }], { width: 1000, height: 1000 })).toBe(1);
  });

  it('falls back to square when there are no dimensions', () => {
    expect(resolve_aspect_ratio([{ width: 0, height: 0 }])).toBe(1);
  });
});
