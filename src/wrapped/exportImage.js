import { toBlob } from 'html-to-image'

const TARGET_WIDTH = 1080 // a crisp 1080×1920 story image

function options(node) {
  return {
    pixelRatio: Math.max(1, TARGET_WIDTH / node.offsetWidth),
    cacheBust: true,
    // Buttons and the confetti layer are for the screen, not the picture.
    filter: (el) => !(el.dataset && 'noExport' in el.dataset),
  }
}

/** Render a DOM node to a PNG blob. */
export async function nodeToPng(node) {
  // Safari sometimes paints an empty first frame while it decodes; rendering
  // twice is the well-known workaround and costs little for one card.
  await toBlob(node, options(node))
  const blob = await toBlob(node, options(node))
  if (!blob) throw new Error('Could not render the image.')
  return blob
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function canShareFiles() {
  try {
    const probe = new File([new Blob()], 'probe.png', { type: 'image/png' })
    return Boolean(navigator.canShare?.({ files: [probe] }))
  } catch {
    return false
  }
}

export async function shareBlob(blob, filename, text) {
  const file = new File([blob], filename, { type: 'image/png' })
  await navigator.share({ files: [file], text })
}
