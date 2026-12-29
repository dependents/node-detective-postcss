import { describe, it, expect } from 'vitest';
import detective, { type Options } from '../index.js';

function assert(source: string, deps: string[], options?: Options) {
  expect(detective(source, options)).toStrictEqual(deps);
}

describe('node-detective-postcss', () => {
  describe('@import', () => {
    it('detects simple imports', () => {
      assert('@import "foo.css"', ['foo.css']);
    });

    it('works with single quotes', () => {
      assert("@import 'foo.css'", ['foo.css']);
    });

    describe('url()', () => {
      it('works with url()', () => {
        assert('@import url("navigation.css");', ['navigation.css']);
      });

      it('works with single quotes', () => {
        assert("@import url('navigation.css');", ['navigation.css']);
      });

      it('works with no quotes', () => {
        assert('@import url(navigation.css);', ['navigation.css']);
      });
    });

    it('detects multiple imports', () => {
      assert('@import "1.css"; @import "2.css"; @import "3.css"', [
        '1.css',
        '2.css',
        '3.css',
      ]);
    });

    it('ignores media', () => {
      assert('@import "printstyle.css" print;', ['printstyle.css']);
    });

    it('ignores media query', () => {
      assert('@import "bar.css" (min-width: 25em);', ['bar.css']);
    });

    it('ignores both media type and media query', () => {
      assert('@import "mobstyle.css" screen and (max-width: 768px);', [
        'mobstyle.css',
      ]);
    });

    it('ignores URLs', () => {
      assert(
        "@import url('https://fonts.googleapis.com/css?family=Roboto:300,400');",
        [],
      );
    });

    it('ignores protocol-relative URLs', () => {
      assert('@import url("//example.com/style.css");', []);
    });

    it('ignores protocol-relative URLs without url()', () => {
      assert('@import "//example.com/style.css"', []);
    });

    it('does not touch the paths', () => {
      assert('@import "../../././bla.css"', ['../../././bla.css']);
    });
  });

  describe('@value', () => {
    // see https://github.com/css-modules/postcss-icss-values
    it('extracts from single values', () => {
      assert("@value primary from 'colors.css';", ['colors.css']);
    });

    it('works with url()', () => {
      assert("@value primary from url('colors.css');", ['colors.css']);
    });

    it('extracts from multiple values', () => {
      assert("@value primary, secondary from 'colors.css';", ['colors.css']);
    });

    it('works with aliases', () => {
      assert(
        "@value small as bp-small, large as bp-large from 'breakpoints.css';",
        ['breakpoints.css'],
      );
    });

    it('works with grouped aliases', () => {
      assert("@value (small as t-small, large as t-large) from 'typo.css';", [
        'typo.css',
      ]);
    });

    it('ignores absolute URLs', () => {
      assert("@value primary from 'https://example.com/colors.css';", []);
    });

    it('leaves simple definitions alone', () => {
      assert('@value mine: #fff;', []);
    });

    it('leaves calculated definitions alone', () => {
      assert('@value mine: calc(1px + 4px)', []);
    });
  });

  describe('declarations', () => {
    it('ignores url() by default', () => {
      assert('.x { background: url(bla.png) }', []);
    });

    it('filters out url() for direct usages', () => {
      assert('.x { background: url(bla.png) }', ['bla.png'], {
        url: true,
      });
    });

    it('filters out url() for deeper nested ones', () => {
      assert(
        ".x { list-style: lower-roman url('../img/shape.png') outside; }",
        ['../img/shape.png'],
        { url: true },
      );
    });

    it('finds url() in cursor definitions', () => {
      assert('.x { cursor: url(cursor1.png) 4 12, auto; }', ['cursor1.png'], {
        url: true,
      });
    });

    it('finds both cursor images in -webkit-image-set() when enabled', () => {
      const css =
        ".x { cursor: -webkit-image-set(url('./png/a.png') 1x, url('./png/a@2x.png') 2x) 12 12, auto; }";
      assert(css, []);
      assert(css, ['./png/a.png', './png/a@2x.png'], { url: true });
    });

    it('keeps nested and direct URLs in order while ignoring remote images', () => {
      assert(
        '.x { background: url(a.png), image-set(url(b.png) 1x, url(//cdn.example.com/b.png) 2x), url(c.png); }',
        ['a.png', 'b.png', 'c.png'],
        { url: true },
      );
    });

    it('finds url() in @font-face', () => {
      assert(
        '@font-face { font-family: myFirstFont; src: url(sansation_light.woff); }',
        ['sansation_light.woff'],
        { url: true },
      );
    });

    it('finds url() in @value definitions', () => {
      assert('@value x: url(bummer.png)', ['bummer.png'], { url: true });
    });

    it('ignores absolute URLs', () => {
      assert('.x { background: url(https://example.com/img.png) }', [], {
        url: true,
      });
    });

    it('ignores protocol-relative URLs', () => {
      assert('.x { background: url(//example.com/img.png) }', [], {
        url: true,
      });
    });

    it('finds multiple url() in one declaration', () => {
      assert('.x { background: url(a.png), url(b.png) }', ['a.png', 'b.png'], {
        url: true,
      });
    });

    it('ignores base64 data: URLs', () => {
      assert(
        '.x { background: url(data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7)}',
        [],
      );
    });

    it('ignores SVG data: URLs', () => {
      const css = `svg {
        -webkit-mask-image: url('data:image/svg+xml;utf8,<svg viewBox="0 0 32 32" width="32" height="32" xmlns="http://www.w3.org/2000/svg"><defs><mask id="mask"><rect x="0" y="0" width="32" height="32" fill="#fff"/><rect x="14" y="-10" width="40" height="20" rx="10" fill="#000"/></mask></defs><rect x="0" y="0" width="32" height="32" mask="url(#mask)"/></svg>');
      }`;
      assert(css, []);
    });
  });

  describe('error handling', () => {
    it('works for broken CSS', () => {
      expect(() => detective('--')).toThrow(new detective.MalformedCssError());
    });
  });
});
