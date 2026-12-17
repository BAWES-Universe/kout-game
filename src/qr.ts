/*!
 * qrcode-generator, Copyright (c) 2009 Kazuhiko Arase
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
import qrcode from 'qrcode-generator'

/** Encode the private invite entirely on this device. Only module coordinates enter the markup. */
export function inviteQR(url: string): string {
  const bytes = new TextEncoder().encode(url)
  // Version 40 at correction level M holds at most 2331 bytes. Keep link sharing usable beyond that.
  if (!bytes.length || bytes.length > 2331) return ''
  const qr = qrcode(0, 'M')
  qr.addData(String.fromCharCode(...bytes), 'Byte')
  qr.make()

  const n = qr.getModuleCount()
  const size = n + 8 // Four blank modules on every side.
  let path = ''
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.isDark(y, x)) continue
      const start = x
      while (x + 1 < n && qr.isDark(y, x + 1)) x++
      path += `M${start} ${y}H${x + 1}v1H${start}Z`
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="invite-qr" aria-hidden="true" viewBox="-4 -4 ${size} ${size}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${size}" height="${size}" fill="white" stroke="none"/><path d="${path}" fill="black" stroke="none"/></svg>`
}
