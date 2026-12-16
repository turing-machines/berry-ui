import {useEffect, useMemo, useState} from 'react'
import {Platform, ScrollView, View} from 'react-native'
import {fileExtension, fileName, mediaFormat, type FileFormat} from '../../../utils/file-format.ts'
import type {MediaDisplayProps, MediaSource} from '../platform/media-contracts.ts'
import type {CodeProps} from '../ui/contracts.ts'
import type {MediaPart} from '../../../adapters/content/parts.ts'
import {mediaBytes} from '../platform/media'
import {VisualFile} from './visual-file.tsx'
import {Code} from '../platform/code'
import {Prose} from '../platform/prose'
import {Diagram} from '../platform/diagram'
import {codeParts} from '../rendering.ts'
import {readTextPreview, type TextPreview} from '../media.ts'
import {Button} from '../ui/button.tsx'
import {Text} from '../ui/text.tsx'
import {ProgressIndicator} from '../ui/progress-indicator.tsx'
import {useStyle} from '../ui/style.tsx'
import {noticeText} from '../../../adapters/http/problem.ts'
import {FileDocument} from './file-document.tsx'
import {documentPreview} from '../file-document.ts'
import {encodeBase64} from '../../../utils/base64.ts'
import {encode} from '../../../runtime/memory/value.ts'
import {sourceLink} from '../annotation.ts'
import {usePresentationReady} from '../ui/presentation.tsx'
import {DocumentViewState} from '../document.ts'

type Source = Omit<CodeProps, 'text' | 'language' | 'title' | 'embedded' | 'fill' | 'fit'>
export type MediaProps = Readonly<{
  part: MediaSource['part'] | Readonly<{text: string; mediaType: string; filename?: string}>
  thumbnail?: boolean; fit?: boolean; contentFit?: MediaDisplayProps['contentFit']; autoPlay?: boolean; source?: Source; truncated?: boolean
  viewState?: DocumentViewState
  onAspect?: ((aspect: number) => void) | undefined
  onOpen?: ((part: MediaPart) => void) | undefined
}>

// One presentation decision for attachments, workspace files and link previews.
// Code/Prose/Diagram own those renderings; file entry points must never add a
// second Markdown parser or Mermaid runtime.
export function Media({part: input, thumbnail = false, fit = false, contentFit, autoPlay = false, source, truncated = false, onAspect, onOpen, viewState: retained}: MediaProps) {
  // New projections may allocate a new descriptor for the same representation.
  // Decoder lifetime follows its authority and content, not that allocation.
  const identity = 'source' in input ? encode(input.source) : 'raw' in input ? input.raw : 'url' in input ? input.url : input.text
  const kind = 'source' in input ? 'file' : 'raw' in input ? 'inline' : 'url' in input ? 'url' : 'text'
  const owner = 'source' in input ? input.api : undefined, bytes = 'source' in input ? input.bytes : undefined
  const part = useMemo(() => input, [identity, kind, owner, bytes, input.mediaType, input.filename])
  // Retained files keep the original authorized history position. A workspace
  // text view keeps its document state by the source supplied by its editor.
  const address = 'text' in part && source?.source ? source.source : identity
  const viewState = useMemo(() => retained ?? new DocumentViewState(), [retained, address, kind, owner, input.mediaType, input.filename])
  const link = sourceLink('url' in part ? part.url : '', part.filename, part.mediaType)
  return <View {...{dataSet: {mediaType: part.mediaType, ...link ? {provenance: JSON.stringify([{type: 'SpecificResource', source: link}])} : {}}}}
    style={{width: '100%', minHeight: 0, ...thumbnail ? {height: '100%'} : fit ? {flexShrink: 1} : {flex: 1}}}>
    <MediaContent part={part} thumbnail={thumbnail} fit={fit} contentFit={contentFit} autoPlay={autoPlay} source={source} truncated={truncated} onAspect={onAspect} onOpen={onOpen} viewState={viewState} />
  </View>
}

function MediaContent({part, thumbnail, fit, contentFit, autoPlay, source, truncated, onAspect, onOpen, viewState}: Pick<MediaProps, 'onAspect' | 'onOpen' | 'contentFit'> & {
  part: MediaProps['part']; thumbnail: boolean; fit: boolean; autoPlay: boolean; truncated: boolean; source: Source | undefined
  viewState: DocumentViewState
}) {
  const format = mediaFormat(part.mediaType, part.filename)
  if ('text' in part) return <TextFile viewState={viewState} text={part.text} truncated={truncated} format={format} filename={part.filename} source={source} fit={fit} />
  const preview = documentPreview(format)
  if (preview) return <FileDocument viewState={viewState} part={part} kind={preview} fit={fit}
    thumbnail={preview === 'image' && thumbnail} onAspect={preview === 'image' ? onAspect : undefined} onOpen={preview === 'archive' ? onOpen : undefined} />
  if (format.text) return <LoadedText viewState={viewState} part={part} format={format} source={source} fit={fit} />
  if (format.kind === 'pdf') return <FileDocument viewState={viewState} part={part} kind="pdf" fit={fit} />
  // Native's WebView hosts the same interactive image viewport as the web
  // client; static thumbnails remain cheap platform images.
  if (format.kind === 'image' && Platform.OS !== 'web' && !thumbnail && !fit)
    return <FileDocument viewState={viewState} part={part} kind="image" fit={fit} thumbnail={thumbnail} onAspect={onAspect} />
  if (format.kind === 'image' || format.kind === 'audio' || format.kind === 'video') {
    return <VisualFile viewState={viewState} part={part} kind={format.kind} thumbnail={thumbnail} fit={fit} contentFit={contentFit} autoPlay={autoPlay} onAspect={onAspect} />
  }
  return <Text>This file cannot be displayed here. Download the original to open it.</Text>
}

function LoadedText({part, format, fit, source, viewState}: {viewState: DocumentViewState; part: MediaSource['part']; format: FileFormat; fit: boolean; source: Source | undefined}) {
  const [loaded, setLoaded] = useState<{part: typeof part; value: TextPreview | {error: string}}>()
  usePresentationReady(loaded?.part === part)
  useEffect(() => {
    const controller = new AbortController()
    void readTextPreview(part, AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]), undefined, mediaBytes).then(
      value => {if (!controller.signal.aborted) setLoaded({part, value})},
      error => {if (!controller.signal.aborted) setLoaded({part, value: {error: noticeText(error)}})})
    return () => controller.abort()
  }, [part])
  if (!loaded || loaded.part !== part) return <ProgressIndicator label="Opening file" fill />
  if ('error' in loaded.value) return <Text accessibilityRole="alert">{loaded.value.error}</Text>
  return <TextFile viewState={viewState} {...loaded.value} format={format} filename={part.filename} source={source} fit={fit} />
}

function TextFile({text, truncated, format, filename, source, fit, viewState}: TextPreview & {
  viewState: DocumentViewState
  format: FileFormat; filename: string | undefined; source: Source | undefined; fit: boolean
}) {
  const {color, scaled} = useStyle()
  const spreadsheet = useMemo(() => format.kind === 'spreadsheet'
    ? {raw: encodeBase64(new TextEncoder().encode(text)), mediaType: format.mediaTypes[0], ...filename === undefined ? {} : {filename}} : undefined,
  [text, format, filename])
  const language = fileExtension(filename ?? '') || (filename ? fileName(filename).toLowerCase() : format.extensions[0]) || 'text'
  const parts = codeParts(text, format.preview === 'markdown' ? 'markdown' : language)
  const preview = format.kind === 'spreadsheet' ? 'spreadsheet' : format.preview === 'mermaid' ? 'mermaid'
    : format.preview === 'markdown' && parts.every(part => part.frontmatter || ['md', 'markdown'].includes(part.language)) ? 'markdown' : undefined
  const [choice, setChoice] = useState<{line: number | undefined; navigation: number | undefined; source: boolean}>()
  // Citations address original source lines. A prior preview choice cannot
  // hide a new citation; truncated syntax is never presented as a whole file.
  const showSource = truncated || !preview || (choice?.line === source?.line && choice?.navigation === source?.navigation
    ? choice?.source ?? source?.line !== undefined : source?.line !== undefined)
  return <View style={{width: '100%', ...fit ? {flexShrink: 1} : {flex: 1}, minHeight: 0}}>
    {preview && !truncated && <View style={{flexDirection: 'row', justifyContent: 'flex-end'}}>
      <Button label={showSource ? 'Preview' : 'Source'} onPress={() => setChoice({line: source?.line, navigation: source?.navigation, source: !showSource})} />
    </View>}
    {truncated && <Text style={{color: color.muted, padding: scaled(8)}}>Showing part of this file. Open or download the original for the complete contents.</Text>}
    {showSource ? <Code text={text} language={language} {...filename ? {title: fileName(filename)} : {}} {...source} fill fit={fit} />
      : preview === 'spreadsheet' ? <FileDocument viewState={viewState} part={spreadsheet!} kind="spreadsheet" fit={fit} />
      : <ScrollView style={{...fit ? {flexGrow: 0, maxHeight: 400} : {flex: 1}}} contentContainerStyle={{padding: scaled(12)}}>
        {preview === 'mermaid' ? <Diagram source={text} complete /> : parts.map((part, index) => part.frontmatter
          ? <Code key={index} text={part.text} language={part.language} /> : <Prose key={index} text={part.text} />)}
      </ScrollView>}
  </View>
}
