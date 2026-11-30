import { useEffect, useRef, useState } from 'react'
import { ProductImageCropper } from '../components/ProductImageCropper'

export function useProductImageCrop(ratio: number) {
  const [source, setSource] = useState<string | null>(null)
  const resolveCrop = useRef<((image: string | null) => void) | null>(null)
  useEffect(() => () => { resolveCrop.current?.(null); resolveCrop.current = null }, [])

  const cropImage = (image: string): Promise<string | null> => new Promise((resolve) => {
    resolveCrop.current?.(null)
    resolveCrop.current = resolve
    setSource(image)
  })
  const finish = (image: string | null) => {
    resolveCrop.current?.(image)
    resolveCrop.current = null
    setSource(null)
  }

  return {
    cropImage,
    cropDialog: source ? <ProductImageCropper key={source} source={source} ratio={ratio} onComplete={finish} /> : null,
  }
}
