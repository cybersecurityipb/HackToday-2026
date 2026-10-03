# astaga berKIDding — hints

Four hints, in climbing order, for the platform's hint list. They assume the
player has nothing but the running instance: every one of them points at
something the site itself says out loud, so none of them requires the source.

`README.md` deliberately has no hint section; this file is the text to paste.
The Indonesian block is the one to use (the description players see is
Indonesian); the English block is the same hints for reference.

## Indonesian

1. **Panel penolakan itu pintu masuknya.** Klaim pass pembaca dulu, lalu buka
   Editor's Desk. Panel yang muncul di bawah pesan error menyebut header apa
   yang dipakai desk untuk mencari kuncinya, dan menampilkan nilai header itu
   apa adanya.

2. **Header itu, `kid`, sepenuhnya milikmu.** Nilainya dibaca dari pass
   sebelum tanda tangan diperiksa, lalu dipakai apa adanya untuk menyusun path
   kunci. Tidak ada halaman di situs ini yang membongkar pass untukmu — decode
   sendiri dua segmen pertama pass-mu (base64), lalu lihat isinya.

3. **`kid` itu path, bukan nama.** Kirim nilai yang bukan berkas kunci dan
   panelnya akan mencetak path lengkap yang dicarinya. Di situ kelihatan di
   direktori mana kunci disimpan, dan bagaimana nilaimu disambung ke sana.
   Tidak ada yang menyaring `..`.

4. **Kamu tidak perlu membaca kuncinya.** Aplikasi ini tidak pernah
   mengembalikan isi berkas apa pun, dan exploit-nya juga tidak butuh itu.
   Server menandatangani pakai *isi* berkas yang ditunjuk `kid`, jadi tunjuk
   berkas yang isinya tetap dan publik, pakai byte-nya persis sebagai kunci
   penandatangan, lalu forge pass dengan `role: editor`.

## English

1. **The rejection panel is the way in.** Claim a reader pass, then open the
   Editor's Desk. The panel under the error names the header the desk used to
   look up its key, and echoes that header's value back to you.

2. **That header, `kid`, is entirely yours.** Its value is read from the pass
   before the signature is checked, and used as-is to build the key path.
   Nothing on the site decodes a pass for you — base64-decode the first two
   segments of your own pass and look.

3. **`kid` is a path, not a name.** Send a value that is not a key file and the
   panel prints the full path it searched. That shows you which directory the
   keys live in, and how your value is stitched onto it. Nothing filters `..`.

4. **You never have to read the key.** The app never returns file contents, and
   the exploit does not need them. The server signs with the *contents* of
   whatever file `kid` names — so point it at a file whose contents are fixed
   and public, use those exact bytes as the signing key, and forge a pass with
   `role: editor`.
