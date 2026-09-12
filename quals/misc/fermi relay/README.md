# fermi relay

## Author
nvrzqy

## Categories
Misc

## Description 
The Fermi Research Relay has recovered its last backup after a failed deep-space survey sync. Inside the archive are scattered research artifacts, observation logs, and object records from a project estimating how likely it is that life exists beyond Earth.

Reconstruct the relay’s findings and determine what the researchers concluded.

## Hint

# Flag
### HackToday26{there_is_a_high_chance_we_might_not_be_alone_according_to_the_drake_equation}


# Solution

The challenge starts from `last_backup.zip`, then moves through local forensics, OSINT, an encrypted audio file, a deployed research portal, and one final log-analysis layer.

Intended high-level path:

```text
last_backup.zip
  -> read README files
  -> sort photo EXIF timestamps
  -> read EXIF comments
  -> 162173
  -> OSINT: (162173) Ryugu
  -> backup_02.zip / RYUGU
  -> flag part 1 + telemetry date
  -> NASA APOD OSINT
  -> Rick Scott
  -> unlock audio.wav.zip
  -> spectrogram
  -> 6EQUJ5
  -> recover damaged users.sql
  -> login to web portal
  -> unlock restricted dataset
  -> flag part 2 + Drake Equation values + observatory log
  -> calculate N = 20
  -> decode line 20 hex
  -> flag part 3
```

## 1. Start From The Backup

Extract `last_backup.zip`.

The first README says:

```text
Fermi Relay - last recovered backup

Some signals belong to dates.
Some numbers belong to names.
```

This tells players that the archive is about correlating signals, dates, and names.

The extracted archive contains:

```text
README.txt
photo signal/
audio/
backup/
```

## 2. Read The Photo README

Inside `photo signal/`, the README says:

```text
space holds so much chaos and precision

the photo signals received are out of order
```

This points to ordering the images before reading their hidden values.

Run:

```bash
exiftool "photo signal"/*.jpg
```

Sort the six images by `DateTimeOriginal`.

The chronological order is:

```text
image_04.jpg -> Comment 1
image_02.jpg -> Comment 6
image_06.jpg -> Comment 2
image_01.jpg -> Comment 1
image_05.jpg -> Comment 7
image_03.jpg -> Comment 3
```

Reading the comments in timestamp order gives:

```text
162173
```

## 3. Identify The Object

Search:

```text
162173
```

This identifies asteroid:

```text
(162173) Ryugu
```

So the correct object folder is:

```text
RYUGU/
```

## 4. Choose The Correct Backup

Inside `backup/`, there are three zip files:

```text
backup_01.zip
backup_02.zip
backup_03.zip
```

`backup_02.zip` contains the object archive. Its README says:

```text
The object archive survived.
Every object folder uses the same file layout.

Use the recovered pivot to choose the correct object.
```

There are many object folders, and all use the same file layout:

```text
flag.txt
image.dat
observation.txt
telemetry.dat
```

Many folders contain convincing decoy flag fragments. The pivot `162173` is what selects `RYUGU`.

## 5. Get Flag Part 1

Open:

```text
backup_02/RYUGU/flag.txt
```

This gives flag part 1:

```text
HackToday26{there_is_a
```

## 6. Read Ryugu Telemetry

Open:

```text
backup_02/RYUGU/telemetry.dat
```

It contains:

```text
DATE=2020 May 2
```

This date is used for the next OSINT step.

## 7. Use The Audio README

Inside `audio/`, the README says:

```text
Who took the photo of what NASA showed the world that day?
```

The date from `RYUGU/telemetry.dat` points to NASA Astronomy Picture of the Day.

Search:

```text
NASA APOD 2020 May 2
```

The answer asks for the photographer/credit, not the title.

The photographer is:

```text
Rick Scott
```

Use this as the password for:

```text
audio/audio.wav.zip
```

## 8. Analyze The Audio

Extract the audio with:

```text
Rick Scott
```

Listening normally is not enough. Open the WAV in a spectrogram-capable tool such as Audacity, Sonic Visualiser, or an online spectrogram viewer.

The spectrogram reveals:

```text
6EQUJ5
```

This is also associated with the famous Wow! Signal, reinforcing the SETI/Fermi Paradox theme.

## 9. Recover The User Dump

The web portal requires credentials, but `archive/db/users.sql` is not a clean text dump anymore. It is a damaged recovery artifact with binary/noise bytes between printable SQL fragments.

Opening it normally may look corrupted. Inspect the file type or printable strings:

```bash
file archive/db/users.sql
strings archive/db/users.sql
```

The header hints at the intended method:

```text
FERMI_RECOVERED_SQL_DUMP
damaged_sector_map=7,12,19
printable_records_survived
```

The printable strings recover the important SQL records, including active usernames and their `password_hash` values.
## 10. Use The Web Portal

The challenge description or initial notes should provide the deployed Fermi Research Relay portal link.

As a guest, the portal only shows public research material. To access restricted data, log in using credentials recovered from:

```text
archive/db/users.sql
```

The portal accepts:

```text
username = one of the active usernames
password = the exact password_hash value from users.sql
```

Example:

```text
username: ops
password: $2y$10$XqvUqKQKJrN4o8vgwyhd6OMrF4G4WxMhWp2DeCOOVP0QvMrr0yE.e
```

The disabled `drake` account should not work.

## 11. Unlock The Restricted Dataset

After login, the restricted dataset asks for a passphrase.

The logged-in hint says:

```text
The audio archive was not meant to be listened to.
Some signals keep their shape better than their sound.
```

Use the spectrogram result:

```text
6EQUJ5
```

This unlocks the restricted dataset.

## 12. Get Flag Part 2

The unlocked dataset contains flag part 2:

```text
_high_chance_we_might_not_be_alone
```

It also provides Drake Equation parameters:

```text
R* = 10
fp = 0.5
ne = 2
fl = 0.5
fi = 0.1
fc = 0.2
L = 200
```
The observatory log is available, but it is not released immediately. The portal asks the player to conclude the research first.

## 13. Calculate The Drake Equation

The Drake Equation is:

```text
N = R* x fp x ne x fl x fi x fc x L
```

Substitute the provided values:

```text
N = 10 x 0.5 x 2 x 0.5 x 0.1 x 0.2 x 200
N = 20
```

The result is not only a fictional estimate of detectable civilizations. It is also the required research conclusion.

Submit this value in the portal popup:

```text
20
```

If the answer is correct, the portal downloads:

```text
observation.log
```

The same value is also the index for the final log.

## 14. Decode The Observatory Log

Open `observation.log`.

It has 40 numbered lines:

```text
01  ...
02  ...
...
20  ...
...
40  ...
```

Every line is valid hex and decodes to a plausible hidden message. This prevents players from finding the answer just by decoding one obvious line.

Use the Drake Equation result:

```text
N = 20
```

So inspect line 20:

```text
20  5F 61 63 63 6F 72 64 69 6E 67 5F 74 6F 5F 74 68 65 5F 64 72 61 6B 65 5F 65 71 75 61 74 69 6F 6E 7D
```

Decode the hex:

```text
_according_to_the_drake_equation}
```

This is flag part 3.

## Final Flag

Combine the three fragments:

```text
HackToday26{there_is_a
_high_chance_we_might_not_be_alone
_according_to_the_drake_equation}
```
