import {Image, View} from 'react-native'
import {useEffect, useState} from 'react'
import {useScreenActive} from '../ui/screen-activity.ts'
import {Text} from '../ui/text.tsx'
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio'
import { useVideoPlayer, VideoView } from 'expo-video'
import type {LoadedMedia, MediaDisplayProps, MediaSource} from './media-contracts.ts'
import {File, Paths} from 'expo-file-system'
import {randomUUID} from 'expo-crypto'
import {fetch as request} from 'expo/fetch'
import {fetchMedia, previewBytes} from '../media.ts'
import { useStyle } from '../ui/style.tsx'
import {Button} from '../ui/button.tsx'

function Video({ uri, thumbnail, fit, contentFit, autoPlay, onAspect }: { uri: string; thumbnail: boolean; fit: boolean; contentFit: NonNullable<MediaDisplayProps['contentFit']>; autoPlay: boolean; onAspect: MediaDisplayProps['onAspect'] }) {
  const active = useScreenActive()
  const player = useVideoPlayer(uri, player => { player.muted = thumbnail; if (autoPlay && !thumbnail && !fit && active) player.play() })
  useEffect(() => {if (!active) player.pause()}, [active, player])
  useEffect(() => {
    const report = () => {const size = player.videoTrack?.size; if (size?.height) onAspect?.(size.width / size.height)}
    report()
    const subscription = player.addListener('videoTrackChange', report)
    return () => subscription.remove()
  }, [player, onAspect])
  return <VideoView player={player} nativeControls={!thumbnail} contentFit={contentFit} style={{ width: '100%', ...fit ? {aspectRatio: 16 / 9, maxHeight: 280} : {height: '100%'} }} />
}
function Audio({ uri, autoPlay }: { uri: string; autoPlay: boolean }) {
  const player = useAudioPlayer(uri), status = useAudioPlayerStatus(player)
  const active = useScreenActive()
  // The SDK releases playback on unmount; do not address its disposed player.
  useEffect(() => {if (autoPlay && active) player.play()}, [player, autoPlay])
  useEffect(() => {if (!active) player.pause()}, [active, player])
  const {color, scaled, type} = useStyle()
  return <View style={{flexDirection: 'row', alignItems: 'center', gap: scaled(8)}}>
    <Button label={status.playing ? 'Pause audio' : 'Play audio'} onPress={() => status.playing ? player.pause() : player.play()} />
    <Text style={{color: color.secondary, ...type.bodyMedium, fontVariant: ['tabular-nums']}}>{Math.floor(status.currentTime)} / {Math.floor(status.duration)} s</Text>
  </View>
}
export function MediaDisplay({kind, uri, filename, thumbnail, fit, contentFit = 'contain', autoPlay = false, onAspect}: MediaDisplayProps) {
  const [ratio, setRatio] = useState(1)
  if (kind === 'image') return <Image accessibilityLabel={filename ?? 'Image'} source={{uri}} resizeMode={contentFit}
    onLoad={event => {const {width, height} = event.nativeEvent.source; if (height) {setRatio(width / height); onAspect?.(width / height)}}}
    style={{width: '100%', ...fit ? {aspectRatio: ratio, maxHeight: 280} : {height: '100%'}}} />
  if (kind === 'video') return <Video uri={uri} thumbnail={thumbnail} fit={fit} contentFit={contentFit} autoPlay={autoPlay} onAspect={onAspect} />
  if (kind === 'audio') return <Audio uri={uri} autoPlay={autoPlay && !fit} />
  return null
}

export async function loadMedia(part: MediaSource['part'], signal: AbortSignal): Promise<LoadedMedia> {
  if ('url' in part) return {part, release: () => {}}
  const file = new File(Paths.cache, `${randomUUID()}-${(part.filename ?? 'attachment').replace(/[^a-zA-Z0-9._-]/g, '_')}`)
  try {
    file.create()
    const handle = file.open()
    try {for await (const bytes of previewBytes(part, signal, mediaBytes)) handle.writeBytes(bytes)} finally {handle.close()}
    signal.throwIfAborted()
  }
  catch (error) {if (file.exists) file.delete(); throw error}
  return {part: {url: file.uri, mediaType: part.mediaType, ...part.filename === undefined ? {} : {filename: part.filename}}, release: () => {if (file.exists) file.delete()}}
}

export async function mediaBytes(url: string, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  signal.throwIfAborted()
  // Retained and workspace resources are native cache files here. Their byte
  // stream enters the same bounded decoder as browser and remote resources.
  if (url.startsWith('file:')) return new File(url).stream()
  return fetchMedia(url, signal, request as typeof fetch)
}
