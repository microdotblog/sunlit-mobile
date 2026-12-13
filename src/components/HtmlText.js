import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { group_paragraphs } from '../stores/models/postContent';
import { use_theme } from '../theme/theme';

export default function HtmlText({ paragraphs = [], on_link, number_of_lines, style }) {
  const theme = use_theme();
  const text_style = [styles.text, { color: theme.colors.ink }, style];

  if (number_of_lines) {
    const flattened = paragraphs.flatMap((spans, index) => {
      if (index === 0) {
        return spans;
      } else {
        return [{ text: ' ' }, ...spans];
      }
    });

    return (
      <Text numberOfLines={number_of_lines} style={text_style}>
        {render_spans(flattened, theme, on_link)}
      </Text>
    );
  }

  function render_group(group, index) {
    const content = group.paragraphs.map((spans, paragraph_index) => (
      <Text key={paragraph_index} selectable style={text_style}>
        {render_spans(spans, theme, on_link)}
      </Text>
    ));

    if (!group.quote) {
      return <React.Fragment key={index}>{content}</React.Fragment>;
    }

    const quote_style = {
      borderStartColor: theme.colors.line,
      marginStart: 4 + Math.min(group.quote.depth - 1, 2) * 12,
    };

    return (
      <View key={index} style={[styles.paragraphs, styles.quote, quote_style]}>
        {content}
      </View>
    );
  }

  return <View style={styles.paragraphs}>{group_paragraphs(paragraphs).map(render_group)}</View>;
}

function render_spans(spans, theme, on_link) {
  return spans.map((span, index) => {
    const span_style = [
      span.bold ? styles.bold : null,
      span.italic ? styles.italic : null,
      span.href ? { color: theme.colors.accent } : null,
    ];

    if (span.href && on_link) {
      return (
        <Text key={index} onPress={() => on_link(span.href)} style={span_style}>
          {span.text}
        </Text>
      );
    }

    return (
      <Text key={index} style={span_style}>
        {span.text}
      </Text>
    );
  });
}

const styles = StyleSheet.create({
  paragraphs: {
    gap: 10,
  },
  quote: {
    borderStartWidth: 3,
    paddingStart: 12,
  },
  text: {
    fontSize: 16,
    lineHeight: 23,
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
});
