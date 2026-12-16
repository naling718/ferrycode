import { describe, expect, it } from 'vitest'
import { canPreview, extensionLabel, fileKind } from './fileKind'

describe('fileKind', () => {
  it.each([
    [{ name: 'photo.jpg', type: 'image/jpeg' }, 'image'],
    [{ name: 'clip.mov', type: 'video/quicktime' }, 'video'],
    [{ name: 'song.mp3', type: 'audio/mpeg' }, 'audio'],
    [{ name: 'notes.pdf', type: 'application/pdf' }, 'pdf'],
    [{ name: 'Project.ZIP', type: '' }, 'archive'],
    [{ name: 'grades.xlsx', type: 'application/octet-stream' }, 'spreadsheet'],
    [{ name: 'talk.pptx', type: '' }, 'slides'],
    [{ name: 'essay.docx', type: '' }, 'document'],
    [{ name: 'Main.java', type: '' }, 'code'],
    [{ name: 'IMG_0001.HEIC', type: '' }, 'image'],
    [{ name: 'README', type: '' }, 'other'],
    [{ name: 'data.xyz', type: '' }, 'other'],
  ])('%o is %s', (file, kind) => {
    expect(fileKind(file)).toBe(kind)
  })
})

describe('canPreview', () => {
  it('previews images browsers can draw, not HEIC', () => {
    expect(canPreview({ type: 'image/png' })).toBe(true)
    expect(canPreview({ type: 'image/heic' })).toBe(false)
    expect(canPreview({ type: 'application/pdf' })).toBe(false)
  })
})

describe('extensionLabel', () => {
  it.each([
    ['Report.pdf', 'PDF'],
    ['Essay.docx', 'DOCX'],
    ['archive.tar.gz', 'GZ'],
    ['notes.markdown', 'MARK'],
    ['README', 'FILE'],
    ['.gitignore', 'FILE'],
    ['oops.', 'FILE'],
  ])('%s is labelled %s', (name, label) => {
    expect(extensionLabel(name)).toBe(label)
  })
})
