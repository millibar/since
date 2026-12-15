/**
 * F-DATA-02: テキストをファイルとして書き出す。
 * 共有シートでファイルを渡せる端末（iOS・Android）では共有、それ以外はダウンロード
 */
export async function saveTextFile(
  text: string,
  fileName: string,
): Promise<'shared' | 'downloaded' | 'canceled'> {
  const file = new File([text], fileName, { type: 'application/json' });
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'canceled';
      throw e;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
