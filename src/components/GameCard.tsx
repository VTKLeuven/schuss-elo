import { useRouter } from 'expo-router';
import { Check, Clock3, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SchussGame, SchussGamePlayer } from '../api/contract';
import { firstName, signed, when } from '../format';
import { C, F, S } from '../theme';
import { Cap } from './Cap';
import { Button, Small } from './ui';

/**
 * Een potje in een lijst: twee rijen, één per team, met de winnaar in het goud.
 *
 * Bij een open potje krijgt elke kroonkurk een klein teken: een vinkje voor wie
 * al bevestigde, een kruis voor "klopt niet", een klokje voor wie nog moet. Zo
 * zie je in één blik op wie je wacht. Mag jij nog stemmen, dan staan de twee
 * knoppen er meteen onder: bevestigen is één tik vanaf het beginscherm.
 */

const STATUS_TEXT: Record<SchussGame['status'], string> = {
  pending: '',
  verified: 'Bevestigd',
  rejected: 'Afgekeurd',
  cancelled: 'Ingetrokken',
  expired: 'Verlopen',
};

function Badge({ player }: { player: SchussGamePlayer }) {
  if (player.approval === 'approved')
    return (
      <View style={[styles.badge, { backgroundColor: C.win }]}>
        <Check size={10} color="#fff" strokeWidth={3.5} />
      </View>
    );
  if (player.approval === 'rejected')
    return (
      <View style={[styles.badge, { backgroundColor: C.cap }]}>
        <X size={10} color="#fff" strokeWidth={3.5} />
      </View>
    );
  return (
    <View style={[styles.badge, { backgroundColor: C.inkFaint }]}>
      <Clock3 size={10} color="#fff" strokeWidth={3} />
    </View>
  );
}

function TeamRow({ game, team }: { game: SchussGame; team: 1 | 2 }) {
  const players = game.players.filter((p) => p.team === team);
  const won = game.winnerTeam === team;
  const pending = game.status === 'pending';
  const mine = game.viewer.team === team;
  const delta =
    (mine ? game.viewer.delta : null) ?? players.find((p) => p.userId && p.delta !== null)?.delta ?? null;

  return (
    <View style={[styles.team, won && styles.teamWon]}>
      <View style={styles.caps}>
        {players.map((p, i) => (
          <View key={p.userId} style={i > 0 ? { marginLeft: -10 } : undefined}>
            <Cap size={36} color={p.kring?.color} color2={p.kring?.color2} initials={p.initials} />
            {pending ? <Badge player={p} /> : null}
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.names, mine && styles.namesMine]} numberOfLines={1}>
          {players.map((p) => firstName(p.name)).join(' & ')}
        </Text>
        {won ? <Text style={styles.won}>won</Text> : null}
      </View>
      {game.status === 'verified' && delta !== null ? (
        <Text style={[styles.delta, { color: delta >= 0 ? C.win : C.cap }]}>{signed(delta)}</Text>
      ) : null}
    </View>
  );
}

export function GameCard({
  game,
  onVote,
  busy,
}: {
  game: SchussGame;
  onVote?: (approve: boolean) => void;
  busy?: boolean;
}) {
  const router = useRouter();
  const canVote = game.viewer.canVote && game.viewer.approval === 'pending' && onVote;
  const pending = game.status === 'pending';

  return (
    <Pressable
      onPress={() => router.push(`/potje/${game.id}`)}
      style={({ pressed }) => [styles.card, canVote && styles.cardAsk, pressed && { opacity: 0.85 }]}
    >
      <TeamRow game={game} team={1} />
      <TeamRow game={game} team={2} />
      <View style={styles.foot}>
        <Small>
          {pending
            ? `${game.approvals} van 4 bevestigd, ingegeven door ${firstName(game.createdBy.name)}`
            : STATUS_TEXT[game.status]}
        </Small>
        <Small>{when(game.playedAt)}</Small>
      </View>
      {canVote ? (
        <View style={styles.vote}>
          <Button kind="cap" label="Klopt niet" onPress={() => onVote(false)} disabled={busy} style={{ flex: 1 }} />
          <Button
            kind="glass"
            label="Klopt"
            icon={<Check size={18} color="#fff" strokeWidth={3} />}
            onPress={() => onVote(true)}
            busy={busy}
            style={{ flex: 1.4 }}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.paper,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    padding: S.md,
    gap: 6,
  },
  cardAsk: { borderColor: C.lager, borderWidth: 2 },
  team: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  teamWon: { backgroundColor: C.lagerSoft },
  caps: { flexDirection: 'row', width: 64 },
  names: { fontFamily: F.bodyMedium, fontSize: 16, color: C.ink },
  namesMine: { fontFamily: F.bodyBold },
  won: { fontFamily: F.displayBold, fontSize: 13, color: '#8A6500', marginTop: -1 },
  delta: { fontFamily: F.display, fontSize: 22 },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.paper,
  },
  foot: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6, paddingTop: 2 },
  vote: { flexDirection: 'row', gap: S.sm, marginTop: S.sm },
});
