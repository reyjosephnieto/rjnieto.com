package PrettyURLs;

use strict;
use warnings;
use Exporter 'import';
use HTML::Parser;

our @EXPORT_OK = qw(pretty_url pretty_html);

sub pretty_url {
    my ($url, $current_directory) = @_;
    # Browsers trim surrounding whitespace and strip embedded tabs/newlines.
    # Leave such URLs as authored rather than mistaking their scheme for a path.
    return $url if $url =~ /\A[\x00-\x20]|[\x00-\x20]\z|[\t\r\n]/;
    my ($path, $suffix) = $url =~ /\A([^?#]*)(.*)\z/s;
    return $url unless $path =~ m{(?:\A|/)index\.html\z};

    # Absolute and network-path URLs must point at this site's hostname.
    if ($path =~ m{\A(?:[a-z][a-z0-9+.\-]*:|[/\\]{2})}i) {
        return $url unless $path =~ m{\A(?:https?:)?//rjnieto\.com/}i;
    }
    $path =~ s{index\.html\z}{};
    return (length($path) ? $path : $current_directory) . $suffix;
}

sub pretty_html {
    my ($html) = @_;
    return $html if index($html, 'index.html') < 0;

    my $result = '';
    my $parser = HTML::Parser->new(api_version => 3);
    $parser->handler(default => sub { $result .= $_[0] }, 'text');
    $parser->handler(start => sub {
        my ($tag, $attrs, $positions, $text) = @_;
        # Edit the original attribute tokens in reverse order so that quoting,
        # entities, whitespace and offsets in the generated HTML are preserved.
        for (my $i = @$positions - 4; $i >= 2; $i -= 4) {
            my ($offset, $length, $value_at, $value_len) = @$positions[$i .. $i + 3];
            next unless $value_len;
            my $name = lc substr($text, $offset, $length);
            my $url_metadata = $tag eq 'meta' && $name eq 'content'
                && (($attrs->{property} // $attrs->{name} // '') =~ /\A(?:og|twitter):url\z/i
                    || ($attrs->{itemprop} // '') =~ /\Aurl\z/i);
            next unless $url_metadata || $name =~ /\A(?:href|src|action|formaction|cite|poster)\z/
                || ($tag eq 'object' && $name eq 'data');
            # Classify the browser's decoded attribute before touching the raw
            # token (an external URL can spell its scheme with character references).
            next if pretty_url($attrs->{$name}, './') eq $attrs->{$name};
            my $value = substr($text, $value_at, $value_len);
            my ($quote, $url) = $value =~ /\A(["']?)(.*)\1\z/s;
            substr($text, $value_at, $value_len) = $quote . pretty_url($url, './') . $quote;
        }
        $result .= $text;
    }, 'tagname, attr, tokenpos, text');
    $parser->parse($html);
    $parser->eof;
    return $result;
}

1;
