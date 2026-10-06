import { Screen } from './ui/Screen';
import { Text } from './ui/Text';
import { useUi } from '../lib/theme';

export function LegalScreen({ sections, notice }: { sections: { title: string; body: string }[]; notice: string }) {
  const ui = useUi();
  return (
    <Screen>
      <Text style={ui.muted}>{notice}</Text>
      {sections.map((s) => (
        <Text key={s.title}>
          <Text style={{ fontWeight: '700' }}>{s.title + '\n'}</Text>
          {s.body}
        </Text>
      ))}
    </Screen>
  );
}
