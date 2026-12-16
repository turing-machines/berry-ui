import {useEffect, useMemo, useRef, useState, type ChangeEvent} from 'react'

type PickedFile = Readonly<{file: File; part: {url: string; filename: string; mediaType: string; bytes: number}}>

/** Removed drafts release their URLs. A local transcript can keep its sent
 * parts readable for the lifetime of this picker. */
export function useFilePicker() {
  const input = useRef<HTMLInputElement>(null), urls = useRef(new Set<string>())
  const [files, setFiles] = useState<readonly PickedFile[]>([])
  const parts = useMemo(() => files.map(item => item.part), [files])
  useEffect(() => {
    const owned = urls.current
    return () => {for (const url of owned) URL.revokeObjectURL(url); owned.clear()}
  }, [])
  function select(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.currentTarget.files ?? [], file => {
      const url = URL.createObjectURL(file)
      urls.current.add(url)
      return {file, part: {url, filename: file.name, mediaType: file.type || 'application/octet-stream', bytes: file.size}}
    })
    event.currentTarget.value = ''
    if (picked.length) setFiles(current => [...current, ...picked])
  }
  function discard(items: readonly PickedFile[]) {
    for (const {part} of items) {
      urls.current.delete(part.url)
      URL.revokeObjectURL(part.url)
    }
    setFiles(current => current.filter(file => !items.includes(file)))
  }
  // The preview URL stays in this tab. The transport puts the original file
  // at its matching position in the accepted Content envelope.
  function messageInput(text: string) {
    const content: ({text: string} | {file: null; filename: string; mediaType: string; bytes: number})[] = text ? [{text}] : []
    const uploads = files.map(({file, part}) => {
      const at = '/parts/' + content.length + '/file'
      content.push({file: null, filename: file.name, mediaType: part.mediaType, bytes: file.size})
      return {at, filename: file.name, body: file}
    })
    return {value: uploads.length ? {parts: content} : text, files: uploads}
  }
  return {files, parts, messageInput, inputProps: {ref: input, type: 'file', multiple: true, hidden: true, onChange: select},
    pick: () => input.current?.click(), remove: (index: number) => discard(files.slice(index, index + 1)), clear: () => discard(files),
    take: () => {setFiles([]); return parts}}
}
