---
layout: portfolio
title: Practice Trace
subtitle: From a missed entrance to the next rehearsal
author: Sebastian D’Alessio
course: University of Pennsylvania · CIS 4120/5120 · Fall 2026
demo: https://practice-trace-hci.vercel.app/demo
intro: >-
  A guitarist comes into the bridge a beat early. She hears it right away. At rehearsal the next day, the bassist asks, “Which entrance?” Our team built Practice Trace so she can save the beat while the music plays and let the bassist open it when they rehearse.
---

<section class="chapter" id="role" markdown="1">
<div class="chapter-title" markdown="1">

## My part

</div>
<div class="chapter-body" markdown="1">

I interviewed friends who are musicians and looked at how popular films portray the pressure and devotion involved in playing well. I built on the team’s Figma prototype and Ansh’s first web implementation. My design work focused on how a player marks a beat mid-song and how a bandmate finds it later.

{% include figure.html file="hero" width="1780" height="740" alt="Maya's song is at bar 60, beat two. Her private note is still attached to bar 57, beat one." caption="Solo practice in the released website. Playback has reached bar 60. Maya’s note still points to bar 57, beat one." %}

### What I took from *Whiplash*

When Fletcher tells his drummer, Andrew, “Not quite my tempo,” Andrew knows his teacher is unhappy. What could he write down to help him on the next run? My line for the pitch was “Honestly, if I were Andrew, I’d want a bar number.” Practice Trace saves the bar number for Maya, so she can use the note to tell Jordan what to listen for.

**Team** · Ansh Gosain, Dhruv Darbha, Advaith Satish, and Sebastian D’Alessio.

[Mark-to-rehearsal change](https://github.com/dalessioso/practice-trace-hci/commit/f275cb51b99264ff35728e061471d348b0e4a1fa) · [*Whiplash* (2014)](https://www.sonyclassics.com/film/whiplash)
{: .sources }

</div>
</section>

<section class="chapter" id="prototype" markdown="1">
<div class="chapter-title" markdown="1">

## What happened in the bridge?

</div>
<div class="chapter-body" markdown="1">

My interviews with musician friends were one part of our team’s research. Across the conversations, players wanted to flag a difficult passage alone and find it again together. Our early band view showed where marks clustered. The bridge stood out, but a guitarist and a bassist could look at the same cluster and have different entrances in mind.

{% include figure.html file="early" width="1291" height="460" alt="The original band timeline groups several musicians' practice marks into a bridge hotspot." caption="The original band view grouped marks from several musicians into a bridge hotspot." url="https://www.figma.com/make/iIzPqcLij1ltjXuBsmwDgD/High-Fidelity-Prototype" link="Original hi-fi prototype" %}

I kept the original Figma file and tried four-bar phrases in a separate copy, with a part name beside each instrument. A bassist could now point to “Pickup on beat 4” while the guitarist was looking at “Arpeggio entry” in the same bars. I also asked to hear edits during playback, so a musician could judge a change by ear.

{% include figure.html file="study" width="962" height="352" alt="The revised arrangement names the guitar arpeggio and bass pickup within the same four bars." caption="The study copy gave each part a musical name. These are prototype examples from Late Summer." url="https://www.figma.com/make/n7hbHksLJoIJfRSttq3len/Practice-Trace-%E2%80%94-Studio-Platform" link="Revised Figma copy" %}

At our second check-in, our TA approved the technical requirements and asked us to simplify the design. I’d been asking for a score, a timer, and live edits. The feedback made me reconsider what came first. Could a guitarist reach the mark button in time to catch the beat?

</div>
</section>

<section class="chapter" id="rehearsal" markdown="1">
<div class="chapter-title" markdown="1">

## One mark, two musicians

</div>
<div class="chapter-body" markdown="1">

I put **Mark this bar** above the practice timeline. Pressing **M** captures the current bar and beat immediately. Maya can finish the phrase before typing “Wait for the kick before the guitar enters.” The mark starts private. She decides whether Jordan, the bassist, needs to see it.

{% include figure.html file="handoff" width="1780" height="1138" alt="Jordan's rehearsal view shows Maya's guitar cue, bar 57 in his bass score, and a button to loop with the band." caption="Jordan’s signed-in rehearsal view of Cold Morning. Maya’s guitar cue stays on screen above his bass part." %}

### What had to work across accounts

I connected each shared mark to the passage it came from. Jordan opens Maya’s guitar cue, switches to his bass part, and stays at bar 57. He can start a band loop from his browser. Maya can stop it from hers when they’re happy with the entrance.

We checked the release with two signed-in browser sessions. The note appeared in the second session after sharing and was still there after a refresh. In a 390-pixel-wide phone layout, the second player could open the passage, switch parts, and join the loop. Those were functional checks. I still wanted to see whether two musicians could do it unaided.

[Trace correction and shared-loop changes](https://github.com/dalessioso/practice-trace-hci/commit/58cbbc33f59b781885e8d01ecf02cb9aaa791e3b) · [Watch the two-browser loop](https://drive.google.com/file/d/1mdXojQS-r-VRuiON06YXudiAib0DeQtg/view)
{: .sources }

</div>
</section>

<section class="chapter" id="reflection" markdown="1">
<div class="chapter-title" markdown="1">

## Trying the first mark on a phone

</div>
<div class="chapter-body" markdown="1">

For the class presentation, I wanted people scanning our QR code to hear the music while we were still talking. Email verification alone could take longer than my part of the pitch. I added a guest session that opens at the bridge, ready to play.

{% include figure.html file="guest" compact="true" width="804" height="1366" alt="The phone demo opens at the bridge with the Mark this bar button in reach." caption="The QR destination opens Cold Morning at bar 57." %}

### Where the sample ends

Visitors can play the song, mark a beat, and share a note with the sample band inside the same tab. Joining a real band requires an account. That lets a visitor try the decision Maya makes without publishing a practice note to anybody else.

### What I’d test next

I’d give a guitarist and a bassist a song they both know. After separate practice, I’d ask them to pick one entrance to rehearse together. I’d watch whether the guitarist can mark it without losing the phrase and whether the bassist can find it from the cue alone.

A teammate’s a cappella group also expressed interest after seeing the demo. I’d run the same exercise with singers before assuming a bar number is enough for every ensemble.

### A limit of the keyboard shortcut

A singer can tap the phone with a free hand. A guitarist may need both hands for the entrance. I’d pay particular attention to marks that land a beat late and whether players notice they can correct the saved beat afterward.

[Open the guest rehearsal](https://practice-trace-hci.vercel.app/demo) · [Guest-demo implementation](https://github.com/dalessioso/practice-trace-hci/commit/5b36eef04e898467ed789c71dca38a3705a3ffa2) · [Team presentation](https://docs.google.com/presentation/d/1ZnnbCGkfLVKoOUyZB9yc77U1Ek4ymg623c4CQ2BAb24/preview)
{: .sources }

### Credits

Maya and Jordan are fictional demo musicians. The a cappella feedback came from a teammate’s informal demo. I used Google AI Studio and Codex for implementation and iteration, and Codex with Blader’s Humanizer to draft and edit this case study.

</div>
</section>
