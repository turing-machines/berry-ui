import {getDocumentAsync} from 'expo-document-picker'
import {File} from 'expo-file-system'

export const pickPackage = async (maximum: number) => {
    const result = await getDocumentAsync({multiple: false, copyToCacheDirectory: true})
    if (result.canceled) return null
    const asset = result.assets[0]!, file = new File(asset.uri)
    try {
      if (file.size > maximum) throw new Error(`Choose a package smaller than ${maximum / 1024 / 1024} MiB`)
      return {name: asset.name, bytes: await file.bytes()}
    } finally {if (file.exists) file.delete()}
  }
