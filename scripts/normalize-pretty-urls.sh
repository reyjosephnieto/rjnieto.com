#!/usr/bin/env sh

set -eu

# The replacements are ASCII-only; a portable C locale avoids host-specific
# locale failures in minimal render environments.
LC_ALL=C
LANG=C
export LC_ALL LANG

site_dir="${QUARTO_PROJECT_OUTPUT_DIR:-_site}"
script_dir=$(dirname "$0")

if [ ! -d "$site_dir" ]; then
  exit 0
fi

# Quarto emits clean canonical URLs for directory index pages, while its
# sitemap, navigation, and search index normally retain index.html. Keep all
# of those signals aligned with the canonical trailing-slash URLs. This pass
# also makes Quarto's generated navigation controls correct without requiring
# JavaScript to repair their semantics after load.
find "$site_dir" -type f -name '*.html' -exec \
  perl -I"$script_dir" -MPrettyURLs=pretty_html -0pi -e '
    $_ = pretty_html($_);

    my $helpers = qq{<span id="page-top" class="page-top-anchor" aria-hidden="true"></span>\n<a class="skip-link" href="#quarto-document-content">Skip to main content</a>};
    if (s{<span id="page-top" class="page-top-anchor" aria-hidden="true"></span>\s*<a class="skip-link" href="#quarto-document-content">Skip to main content</a>\s*}{}s) {
      s{(<body\b[^>]*>)}{$1\n$helpers}s;
    }

    s{(<button class="navbar-toggler"[^>]*?)\srole="menu"}{$1}g;
    s{<a onclick="window\.scrollTo\(0, 0\); return false;" role="button" id="quarto-back-to-top">}{<a href="#page-top" id="quarto-back-to-top">}g;
    s{(<main class="content" id="quarto-document-content")(?![^>]*\btabindex=)}{$1 tabindex="-1"}g;
  ' {} +

if [ -f "$site_dir/search.json" ]; then
  perl -I"$script_dir" -MPrettyURLs=pretty_url -MJSON::PP -0pi -e '
    my $json = JSON::PP->new->utf8;
    my $records = $json->decode($_);
    die "search.json must contain a JSON array\n" unless ref($records) eq "ARRAY";

    my %seen_href;
    my @unique_records;
    my %moved_teaching_sections = map { $_ => 1 } qw(
      changelog logistics no-class-saturdays class-format assessment
      assessment-dates mathematical-corrections final-examination-exemption
      problem-sheets course-policies about-me
    );

    # Work backwards so that, when Quarto has appended a refreshed record,
    # the newest content and its native index.html objectID survive.
    for my $record (reverse @{$records}) {
      if (ref($record) eq "HASH" && defined($record->{href})) {
        # objectID is the stable MiniSearch record key. Quarto emits it with
        # index.html, so leave it untouched and clean only the navigable URL.
        $record->{href} = pretty_url($record->{href}, "/");

        # Deleted course sources can leave records in an incremental index.
        # Exclude their retired page roots, preserving direct asset URLs.
        next if $record->{href} =~ m{
          \A/?(?:teaching/bulsu/(?:discrete-math|discrete-structures|
              discrete-mathematics|math-modern-world|living-it-era)|mmw)
          /?(?:[?#]|\z)
        }x;

        # Relocated sections can survive an incremental Teaching render.
        # Match only the old landing page, keeping both new subpages intact.
        if ($record->{href} =~ m{\A/?teaching/?(?:\?[^#]*)?\#([^#]+)\z}) {
          next if exists $moved_teaching_sections{$1};
        }

        # A destination anchor should yield one search result. Quarto can
        # retain duplicate records after incremental renders.
        next if $seen_href{$record->{href}}++;
      }

      unshift @unique_records, $record;
    }

    $_ = JSON::PP->new
      ->utf8
      ->canonical
      ->pretty
      ->indent_length(2)
      ->encode(\@unique_records);
  ' "$site_dir/search.json"
fi

if [ -f "$site_dir/sitemap.xml" ]; then
  perl -I"$script_dir" -MPrettyURLs=pretty_url -0pi -e '
    s{<loc>([^<]+)</loc>}{"<loc>" . pretty_url($1, "/") . "</loc>"}ge;
    my %seen;
    my $retired_course_url = qr{
      \Ahttps://rjnieto\.com/(?:teaching/bulsu/(?:discrete-math|
        discrete-structures|discrete-mathematics|math-modern-world|
        living-it-era)|mmw)/\z
    }x;
    s{(\s*<url>\s*<loc>([^<]+)</loc>.*?</url>)}
     {my ($entry, $url) = ($1, $2);
      $url =~ $retired_course_url ? "" : $seen{$url}++ ? "" : $entry}gse;
  ' "$site_dir/sitemap.xml"
fi

# Shared course assets retain their existing public paths after the course
# page moves to /teaching/. Preserve earlier direct PDF and image links from
# these assets; the retired course HTML pages redirect separately.
course_dir="$site_dir/teaching/bulsu/discrete-math"
legacy_course_dir="$site_dir/teaching/bulsu/discrete-structures"
if [ -d "$course_dir" ]; then
  for asset_group in lecture-notes images; do
    if [ -d "$course_dir/$asset_group" ]; then
      mkdir -p "$legacy_course_dir/$asset_group"
      for course_asset in "$course_dir/$asset_group"/*.pdf "$course_dir/$asset_group"/*.webp; do
        [ -f "$course_asset" ] || continue
        cp "$course_asset" "$legacy_course_dir/$asset_group/"
      done
    fi
  done
fi

if [ -f "$site_dir/assets/images/discrete-math-feature.png" ]; then
  cp "$site_dir/assets/images/discrete-math-feature.png" \
    "$site_dir/assets/images/discrete-structures-feature.png"
fi
