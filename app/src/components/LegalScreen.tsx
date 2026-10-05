import { ScrollView, Text } from 'react-native';
import { ui } from '../lib/ui';

export function LegalScreen({ sections, notice }: { sections: { title: string; body: string }[]; notice: string }) {
  return (
    <ScrollView contentContainerStyle={ui.scroll}>
      <Text style={ui.muted}>{notice}</Text>
      {sections.map((s) => (
        <Text key={s.title}>
          <Text style={{ fontWeight: '700' }}>{s.title + '\n'}</Text>
          {s.body}
        </Text>
      ))}
    </ScrollView>
  );
}
