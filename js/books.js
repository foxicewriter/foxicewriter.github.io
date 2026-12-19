window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   Foxice, the library.
   English translations of the books, structured for the reader.
   Block types:
     h   chapter heading (starts a new chapter in the contents)
     sub small sub-heading
     p   paragraph
     key a standalone emphasised line
     ol  numbered list   (items: [])
     ul  bulleted list   (items: [])
     note small closing note
   ============================================================ */

const BOOKS = [
  {
    id: 'a-priori',
    sticker: { kind: 'translated', label: 'Human made, translated with AI', note: 'Written by Foxice. Translated into English with Claude Opus 5.5.', ai: 'AI used for translation: Claude Opus 5.5.', tag: 'translated with AI' },
    title: 'The A Priori God',
    short: 'The A Priori God',
    kicker: 'Philosophy, Theology',
    cats: ['philosophy', 'theology'],
    year: '2026',
    ask: 'If humanity seeks meaning in a silent universe, where does God begin?',
    blurb: 'A short essay on a God defined by what will always transcend us: not dogma, not matter, but the mystery behind why reality exists.',
    cover: { base: '#1f2a35', deep: '#121a22', ink: '#f2e4cd', accent: '#e9b45c', art: 'galaxy' },
    content: [
      { t: 'h', text: 'I' },
      { t: 'p', text: 'God is born from an essential conflict within the human condition. Humans want meaning, and the universe offers us none. This is how Camus defined, in its entirety, the final human condition.' },
      { t: 'p', text: 'But Camus, in the end, fell short in his final definition: he gave no diagnosis and no explanation for this divide. He only described it as something that simply is. It is a plausible and reasonable philosophy, to believe in the absence of reason and to choose life anyway. I do not see it as a negative philosophy, only an incomplete one.' },

      { t: 'h', text: 'II' },
      { t: 'p', text: 'Let us return to the condition of man. Faced with this same condition, man notices something: why is an atom, necessarily, an atom? Why does it have a particular shape, a particular characteristic, a particular force, a particular mode, and so on? This raises a doubt, half of the equation, and any doubt, within human epistemology, demands an answer. For a doubt with no answer, or with no path toward an answer, is a paradox, not a doubt.' },
      { t: 'p', text: 'In light of this, under any branch of philosophy, radical scepticism, empiricism, rationalism and the rest, all arrive at the same conclusion: something transcends the heart of this question. Even those who argue that the atom simply is, with no explanation at all, tend to say that it simply is because of the limited knowledge we have. That brings us back to the starting point, since limited knowledge is not complete knowledge.' },
      { t: 'p', text: 'Any position, however, that claims it already knows the answer is therefore a conspiracy, not a definitive proof.' },
      { t: 'p', text: 'And so man notices an interesting question:' },
      { t: 'ol', items: [
        'We have a doubt that has no answer.',
        'We affirm that the answer to this doubt, at some point, transcends us, whether materially or spiritually.'
      ] },
      { t: 'p', text: 'The god I defend here is born precisely from this question. At the point where the inexplicable takes hold of most of human reason, it follows that the question ends up embracing mystery. Mystery, here, would simply be the act of not knowing the answer to the doubt, without that necessarily eliminating the answer, as the conspiracists claim. Once we establish that an answer transcends us, we can say that it may, in itself, be countless things.' },
      { t: 'p', text: 'Take an example: what is dark matter, in the field of astronomy? We have explanations that theorise what it might be, but we have no way to prove it. A classical theist could come along and tell me that it is God. Even if less robust than a scientific theory, both theories would end up more or less equivalent in pointing to something that is still open. So we can establish one more point: in the face of mystery, anything, even what surpasses our own epistemology, as the sceptics point out, may be true. An infinity of things, we might say.' },
      { t: 'p', text: 'Faced with this universal mystery, humanity keeps on researching, something splendid, which I have no wish to attack in any way. But looking at this research and at the condition we find ourselves in, it can be said that we know almost nothing, and what we do know may be subject to new information born of research into these mysteries.' },

      { t: 'h', text: 'III' },
      { t: 'key', text: 'God is the mystery.' },
      { t: 'p', text: 'God is born precisely at the point, material or spiritual, that is the mystery. He did not create the mystery. He is the mystery itself. Wherever questions arise (where did matter come from, how does it arise, why does it arise) or even more existential ones, such as what is the meaning of life, there we see God at work.' },
      { t: 'p', text: 'God is that which creates and gives meaning. He need not be omnipotent, omniscient and all-good. We shall remain agnostic about that, for we lack the data to confirm it. God may also be, comically, something material that we are able to explain, yet powerful enough, at the same time, for us to call it God. Whatever gives meaning to things, the way mathematics gives us addition, on an infinitely smaller scale, may be called God.' },
      { t: 'p', text: 'He may also, again comically, be something spiritual. Theories in quantum physics that now introduce us to indeterminism may show that what transcends us and gives meaning is far greater than we imagine. And although this might still be illustrated through matter, it may, as classical theists say, point to God. I do not come to decide which is true. I come only to say that God would be something minimally powerful, or perhaps not. It all depends on what transcends us, based on information.' },
      { t: 'p', text: 'God, here, could be both material and spiritual, precisely because the two conclusions walk hand in hand toward the definition of God, even from completely opposite views. That which is unknown and which, depending on our circumstances, may one day be described, or perhaps not, is what, therefore, defines the existence of God.' },
      { t: 'p', text: 'God is not the mystery here, but what is illustrated through it. It is through this illustration that he shows that the answer and the reason, found or not, are what we may call God.' },
      { t: 'key', text: 'God would be, here, a priori to all things: a priori to everyone and to every concept, to every reason, perhaps as creator, perhaps not, but something powerful enough, materially or spiritually, for us to give it that title.' },

      { t: 'h', text: 'IV' },
      { t: 'p', text: 'Before this God, what should I take from him? Just one thing: life. Nothing more, nothing less. This god may or may not preach goodness or evil. He may preach anything at all. That transcends us, and there is no way to know. It is possible to follow a Catholic or an Islamic scripture and still be wrong, once what transcends us is, perhaps, revealed by research.' },
      { t: 'p', text: 'The act of living is itself the greatest victory in the whole universe. To be a consciousness whose explanation also transcends us, and yet, not out of rebellion but simply because it is, to make use of it and feel the wind against your face: this is man’s greatest victory. Everything that contradicts it is man’s invention.' },
      { t: 'p', text: 'When it comes to morality, man must do the same thing he does when trying to discover God: he must think. Man, therefore, must create and test morality, and look for its most rational outcome within what is possible. This does not, in itself, bring him closer to God, that would be blind faith. It may, however, bring man, even by millimetres, closer to an explanation of God. The morality and order of society are the first principle of coordination which, perhaps, will one day explain God.' },
      { t: 'p', text: 'Would good, then, be better than evil? It depends. At the metaphysical level of order, this is a question without an answer. To claim one would be conspiracy. At the rational level, yes. Order, what brings man closer to understanding God, would therefore be the right choice, whether at the rational, emotional or humanitarian level. All of them lead, perhaps, one step closer to God.' },
      { t: 'p', text: 'With every step taken toward knowledge, God is illustrated a little more. This illustration does not come from love, or perhaps it does. I will not cover or debate what I do not know. But what I do know is that, for now, it comes from simply being.' },
      { t: 'p', text: 'I will not go into what is right or wrong in absolute terms. Obviously, depending on the case, the accumulation of knowledge may be postponed for a greater good, one that, in the future, also leads to progress toward God.' },

      { t: 'h', text: 'V' },
      { t: 'p', text: 'In the face of death, what does God represent to me? God represents knowledge and discovery. Today, the effects of death are unknown. Those who offer an answer fall into conspiracy or weak evidence, whether at the rational or the spiritual level.' },
      { t: 'p', text: 'Death, here, is an incentive given to man and illustrated by God: the incentive to discover what it is. And more than that, to discover what it means for life and for the human condition.' },
      { t: 'key', text: 'In a hypothetical universe, discovering that death is the end of everything would be only the beginning. Discovering how to live in light of it would be the second step.' }
    ]
  },

  {
    id: 'trans-women',
    sticker: { kind: 'ai-written', label: 'Human idea, written with AI', note: 'The idea and the argument are Foxice’s. The text was written with AI. Translated into English with Claude Opus 5.5.', ai: 'AI used to write and translate the text: Claude Opus 5.5.', tag: 'written with AI' },
    title: 'Trans Women Are Biological Women',
    short: 'Trans Women Are Biological Women',
    kicker: 'Philosophy, Gender',
    cats: ['philosophy', 'gender'],
    year: '2026',
    ask: 'If an intersex woman with XY chromosomes is a woman, why not a trans woman?',
    blurb: 'A short essay on gender and the body. Whoever draws the line should say which difference matters, and why.',
    cover: { base: '#3a2440', deep: '#24152a', ink: '#f6e6d6', accent: '#e59bb4', art: 'venn' },
    subtitle: 'An essay on gender and the body',
    content: [
      { t: 'h', text: 'I. The Question' },
      { t: 'sub', text: 'What is actually being discussed?' },
      { t: 'p', text: 'If we recognise as a woman an intersex person with XY chromosomes and internal testes, why would those traits, on their own, prevent a trans woman from being recognised as a woman? The question holds even when their histories are different. It forces whoever draws the line to say which difference they consider decisive, and why.' },
      { t: 'p', text: 'To answer it, we need to separate three pieces of information. Sex characteristics include chromosomes, gonads, hormones and anatomy. Sex assigned at birth is the classification made at that moment. Gender identity is how the person themself identifies with respect to gender. Any one of these, on its own, may not be enough to tell us the others. [1]' },
      { t: 'p', text: 'In everyday usage, cis describes a match between a person’s gender and the sex they were assigned at birth. Trans describes an experience in which that match does not exist. An intersex woman can be cis if she was assigned female at birth and identifies as a woman. There are also intersex people who are trans. [1]' },
      { t: 'p', text: 'This essay pushes the provocation to its limit, the claim that trans women and trans men are “not trans, but cis.” The question underneath it is whether the difference between being cis and being trans justifies treating a woman or a man as less legitimate in their gender.' },

      { t: 'h', text: 'II. The Biological Case' },
      { t: 'sub', text: 'Shared traits, different bodies' },
      { t: 'p', text: 'Complete androgen insensitivity is a specific variation of sex development. A woman with this condition may have a 46,XY karyotype, internal testes and external genitalia of typically female appearance. She usually develops breasts at puberty. The vaginal canal tends to be short and to end blindly. There is no uterus. If the testes are removed, oestrogen replacement may be part of her care. [2, 3]' },
      { t: 'p', text: 'A trans woman may have a 46,XY karyotype, have been born with testes, and develop breasts through the use of estradiol. If she has a vaginoplasty that creates a canal, she may have a surgically constructed vaginal canal. The tissue that lines it, and the care it needs, can differ depending on the technique. Some trans women choose other procedures, or have neither surgery nor hormones. [4, 5]' },
      { t: 'p', text: 'These are specific cases. There can be overlap in karyotype, in breast development, or in the presence of testes at birth. “A man’s bone structure,” on the other hand, is a vague expression. To compare two skeletons, one would have to say which measurements are at stake.' },
      { t: 'key', text: 'The reach of the comparison: a single counterexample is enough to bring down a universal rule, even when the people being compared differ in other respects.' },

      { t: 'h', text: 'III. First Objection' },
      { t: 'sub', text: '“But it’s made artificially”' },
      { t: 'p', text: 'If the question is whether a certain tissue exists, the answer depends on the person’s body. When administered estradiol stimulates breast growth, breast tissue develops. The fact that the hormone came from outside does not make that development fictitious. [4]' },
      { t: 'p', text: 'How a characteristic came about may matter for other questions. In a vaginoplasty, for example, the type of lining affects properties such as lubrication and the care required. Nor does saying that a structure performs a certain function imply that it performs every function of another structure with the same name. That is why any equivalence has to be stated in terms of a specific function. [5]' },
      { t: 'p', text: 'The strongest version of the objection is that the developmental pathway matters for classifying sex. It is indeed relevant in a study of how a trait arose. But to conclude that this same history should decide who may be recognised as a woman or a man in every context, another argument would be needed.' },
      { t: 'p', text: 'And what if a trans person does not want to change their body? The argument would lose its coherence if it demanded treatment as a condition of recognition. Medical interventions show that bodily characteristics can change. Recognition of gender concerns the whole person.' },

      { t: 'h', text: 'IV. Second Objection' },
      { t: 'sub', text: '“She is intersex, not a woman”' },
      { t: 'p', text: 'An intersex woman is a person who identifies as a woman and has a variation in her sex characteristics. The word intersex tells us something about her bodily development. By itself, it does not say whether the person is a woman, a man, or has another gender identity. Treating “intersex” as the answer to both questions erases the difference between them. [1]' },
      { t: 'p', text: 'Imagine someone who recognises an intersex person with XY chromosomes as a woman, but says a trans woman cannot be a woman because she has XY. The chromosome is the same in the respect cited. To justify different outcomes, that person would have to put forward another criterion. They might propose anatomy at birth, the developmental pathway, or some other characteristic. The debate then becomes whether that new criterion is relevant to the purpose in question.' },
      { t: 'p', text: 'The bathroom example makes the question concrete. If what we want to protect is the privacy and safety of the people using the space, we can look at the availability of stalls and apply the same rules of conduct to everyone. To defend excluding a trans woman, one would have to show what the exclusion solves, and why her bodily history is relevant there.' },
      { t: 'p', text: 'In a doctor’s office, the question may be different. If a decision depends on the presence of an organ, what matters is whether the patient has that organ. In everyday life and in medical care, first asking what a piece of information is for keeps a bodily difference from becoming a universal criterion.' },

      { t: 'h', text: 'V. The Argument for Men' },
      { t: 'sub', text: 'And trans men?' },
      { t: 'p', text: 'Consider an intersex man with a 46,XX testicular difference of sex development. In this variation, a person can have two X chromosomes, develop testes and have typically male external genitalia. Some people with this variation are given testosterone to develop characteristics such as a deeper voice and facial hair. [6]' },
      { t: 'p', text: 'A trans man may also have XX chromosomes and use testosterone to develop a deeper voice and facial hair. The similarity is limited to the traits mentioned: testosterone does not, for example, make testes develop. Similar external traits can therefore coexist with differences in the gonads and internal anatomy. [6, 7]' },
      { t: 'p', text: 'If someone recognises the first as a man, having two X chromosomes cannot, on its own, exclude the second. The same logic applies to testosterone taken from outside. If its use is compatible with recognising a person as a man in one case, the origin of the hormone is not enough to deny that recognition in another.' },
      { t: 'p', text: 'This puts rules that claim to apply to everyone to the test. A rule based on chromosomes would have to explain the exceptions it already accepts. A rule based on treatment would have to explain why the same kind of intervention would disqualify only one of the two men.' },

      { t: 'h', text: 'VI. Conclusion' },
      { t: 'sub', text: 'How far does the claim hold?' },
      { t: 'p', text: 'Let us return to the opening question. What would the difference be? In concrete cases, it may lie in the sex assigned at birth, in the developmental pathway, in tissues or in health care. The argument requires saying which of these differences is at stake, and why it matters for the conclusion one wants to draw.' },
      { t: 'p', text: 'Read literally, the provocation that trans people are “not trans, but cis” does not hold. Sharing certain characteristics with a cis person does not change what someone was assigned at birth. If two women share a bodily trait, one can still be cis and the other trans. The same goes for two men. The words describe trajectories, and both are compatible with the same gender identity. [1]' },
      { t: 'key', text: 'The thesis that survives is more precise. Trans women are women. Trans men are men.' },
      { t: 'p', text: 'The comparison with intersex people shows why a single bodily trait does not settle the question. Recognition, in turn, also holds for those whose bodies differ from the examples, and for those who choose to keep the word trans as an important part of their own story.' },

      { t: 'h', text: 'References' },
      { t: 'ol', items: [
        'National Academies of Sciences, Engineering, and Medicine (2022). Measuring Sex, Gender Identity, and Sexual Orientation. Chapters 6 and 7.',
        'MedlinePlus Genetics, National Library of Medicine. Androgen insensitivity syndrome.',
        'Gottlieb and Trifiro. GeneReviews® (updated 2017). Androgen Insensitivity Syndrome.',
        'UCSF Gender Affirming Health Program (2016). Overview of feminizing hormone therapy.',
        'UCSF Gender Affirming Health Program (2016). Vaginoplasty procedures, complications and aftercare.',
        'MedlinePlus Genetics, National Library of Medicine. 46,XX testicular difference of sex development.',
        'UCSF Gender Affirming Health Program (2016). Overview of masculinizing hormone therapy.'
      ] },
      { t: 'note', text: 'An essay by Foxice. The idea and argument are the author’s. The text was written with AI and translated into English with Claude Opus 5.5. Retitled for this edition.' }
    ]
  },

  {
    id: 'hard-problem',
    sticker: { kind: 'ai-written', label: 'Human argument, written with AI', note: 'The argument is Foxice’s. The text was written with the help of AI and translated into English with Claude Opus 5.5.', ai: 'AI used to write and translate the text: Claude Opus 5.5.', tag: 'written with AI' },
    title: 'The Hard Problem of Determinism',
    short: 'The Hard Problem of Determinism',
    kicker: 'Philosophy',
    cats: ['philosophy'],
    year: '2026',
    ask: 'When two choices are identical and every bias is stripped away, how does a decision happen?',
    blurb: 'Two identical buttons, an order to press one, and no reason to prefer either. An argument that the agent can be the true origin of a free choice.',
    cover: { base: '#2f2e29', deep: '#1d1c18', ink: '#f4e6ce', accent: '#c6532f', art: 'bust' },
    subtitle: 'A philosophical proposal on the explanatory limits of determinism and the possibility of the agent’s freedom',
    content: [
      { t: 'h', text: 'I. The question' },
      { t: 'p', text: 'The Hard Problem of Determinism is a philosophical dilemma that I propose as a critical argument against determinism, particularly against its application to human decisions.' },
      { t: 'p', text: 'I start from a question I consider insufficiently answered. How does a human agent make a choice when every factor that could make one alternative preferable has been removed? I defend the thesis that a person can be obliged to choose and still keep the freedom to decide which of the alternatives they will carry out.' },
      { t: 'p', text: 'Philosophical determinism, in its causal form, holds that events are determined by prior conditions and by the laws that govern reality. Applied to human decisions, this means our choices would also follow from prior causal conditions, even when we are not aware of them.' },
      { t: 'p', text: 'I propose to ask whether this explanation is enough to understand human choice in its entirety. My hypothesis is that there is a dimension of the agent’s action that is not necessarily explained by identifying the factors that influence their decisions. To investigate it, I propose a thought experiment.' },
      { t: 'h', text: 'II. The two-button experiment' },
      { t: 'p', text: 'Imagine that you are in a room, in front of two tables, each with a button on it. The buttons are absolutely identical:' },
      { t: 'ol', items: [
        'Both have exactly the same colour, shape and size.',
        'They are placed symmetrically with respect to the centre of your field of vision, one on the left and the other on the right.',
        'Both can be seen with the same ease, with no perceptual advantage between them.',
        'Both produce exactly the same result when pressed: absolutely nothing.',
        'Neither button offers any benefit, harm or distinct consequence to the agent.'
      ] },
      { t: 'p', text: 'The symmetry is absolute. Neither button is closer, more prominent or easier to reach than the other.' },
      { t: 'sub', text: 'A neutral agent' },
      { t: 'p', text: 'The physical equality of the buttons is not enough. The person in front of them must also have no preference for either alternative. To guarantee that neutrality, I hypothetically remove the following factors:' },
      { t: 'ul', items: [
        'Personal preferences: there is no preference for the left side or the right.',
        'Handedness: being right-handed or left-handed has no influence on the decision.',
        'Emotions: neither button awakens different feelings, positive or negative.',
        'Anxiety or nervousness: the obligation to choose produces no anxiety, fear or emotional hurry.',
        'Past experience: no memory or earlier experience favours either alternative.',
        'Practical reasons: neither button offers a practical advantage.',
        'Psychological predispositions: there is no prior psychological inclination toward either alternative.',
        'Determining biological conditions: for the purposes of the experiment, no prior biological condition determines which button will be chosen.'
      ] },
      { t: 'p', text: 'These conditions are hypothetical and do not necessarily match how the human brain really works. They exist to isolate what I consider the essential element of the dilemma: the agent as the one responsible for making the choice. Only three relevant elements remain.' },
      { t: 'key', text: 'An agent, two alternatives and the need to choose.' },
      { t: 'sub', text: 'Obliged to choose, free to decide' },
      { t: 'p', text: 'The scientist who is with you in the room gives you a single order:' },
      { t: 'key', text: '“You must press one of the two buttons.”' },
      { t: 'p', text: 'Faced with two absolutely equivalent alternatives, what would stop you from standing in front of the tables forever, never deciding? An order on its own could be disobeyed.' },
      { t: 'p', text: 'To rule that out, suppose the scientist injects you with a hypothetical substance. Its first effect is to produce a desire to choose so intense that abstaining becomes impossible. Sooner or later, you will have to press one of the buttons.' },
      { t: 'p', text: 'Its second effect is to remove impulsiveness, the rush of adrenaline that comes with the situation and any wish to decide quickly. You keep the ability to reflect and have all the time you need. However intense the desire to choose, you will have to do it calmly.' },
      { t: 'p', text: 'It may seem contradictory to want something so intensely and, at the same time, feel no hurry to do it. But I ask the reader: is wanting very much to make a choice the same as wanting to make it as fast as possible?' },
      { t: 'p', text: 'Suppose you spend an hour in front of the tables. At the end of that hour, your desire to choose is still irresistible. But has any reason appeared, just because you want so much to choose, to prefer the left button?' },
      { t: 'p', text: 'The substance has exactly the same effect whichever side you choose. Let us also grant that no other condition, inside or outside you, fixes the side in advance. Only two possibilities remain: pressing the left button or pressing the right one.' },
      { t: 'key', text: 'The scientist has determined that you will choose. Has he also determined what you will choose?' },
      { t: 'h', text: 'III. Why you choose, and why this button' },
      { t: 'p', text: 'The core of the dilemma is not simply that there are two equivalent alternatives. It lies in the relation between the absence of specific determining factors and the agent’s ability to act.' },
      { t: 'p', text: 'In everyday life we explain our decisions by appealing to many factors. Someone chooses a food because they like its taste, takes a road because it is shorter, or does something because they believe it will have good consequences. These explanations identify conditions that contribute to a decision.' },
      { t: 'p', text: 'The button experiment removes exactly these elements. There is no preference, benefit, harm, emotion, relevant memory or prior condition that favours one of the options. Even so, the agent must choose. Two different questions must therefore be kept apart:' },
      { t: 'ol', items: [
        'Why does the agent choose? Because they received an order, and the substance made the desire to obey it irresistible.',
        'Why does the agent choose precisely the left button, and not the right one? This is the question the experiment leaves open.'
      ] },
      { t: 'p', text: 'The order and the substance explain why there will be an action. The explanation would be the same if the person pressed the other button. Likewise, the existence of the buttons explains which actions are available, but not why one of them is actually carried out.' },
      { t: 'p', text: 'Making the desire stronger changes nothing here. However intense it becomes, either button satisfies it equally. How could a stronger desire to choose provide a preference for the left or the right?' },
      { t: 'key', text: 'If nothing determines which alternative must be chosen, how can a specific choice be made?' },
      { t: 'h', text: 'IV. Assuming is not explaining' },
      { t: 'p', text: 'Determinism is usually presented as the thesis that events are necessary consequences of prior conditions and the laws of nature. Applied to human behaviour, it implies that choices are such consequences too.' },
      { t: 'p', text: 'I consider it necessary to distinguish between claiming that a decision is determined and actually explaining how it is determined. Saying that the agent will necessarily choose a certain button because prior causes exist does not, by itself, identify which causes would explain the decision.' },
      { t: 'p', text: 'In the experiment, every condition that would favour one alternative has been hypothetically removed. Claiming that the agent would still choose a certain button because of some unknown determining condition may be a philosophical possibility, but the claim needs further explanation. A deterministic explanation should not be considered proven simply because we assume that every choice must be determined.' },
      { t: 'p', text: 'This does not mean that the lack of a known deterministic explanation proves free will. It means we should recognise the difference between what has actually been explained and what is assumed to be true.' },
      { t: 'p', text: 'History offers a warning. In some contexts of antiquity, natural events were explained by the actions of gods. I am not saying determinism is a mythological explanation. The comparison concerns only the risk of using an explanatory framework as a final answer before showing that it really clarifies the phenomenon in question.' },
      { t: 'p', text: 'Biological, psychological and social conditioning is compatible with causal explanations of behaviour. But that does not mean we already have a complete philosophical and scientific account of the relation between consciousness, agency and decision.' },
      { t: 'key', text: 'Not knowing a cause does not show that it does not exist. But presupposing a determining cause does not, by itself, demonstrate it either.' },
      { t: 'p', text: 'Determinism may be a correct description of reality. My position is not that it has been refuted, but that we cannot treat it as a settled conclusion about human choice merely by using determinism itself as the explanation.' },
      { t: 'h', text: 'V. Influence versus determination' },
      { t: 'p', text: 'A central part of my proposal is to distinguish the factors that influence a choice from the act of choosing itself.' },
      { t: 'p', text: 'In everyday life, decisions are constantly influenced by psychological, social, emotional and biological conditions. Our desires, experiences, knowledge and circumstances take part in how we weigh alternatives. Influence can change preferences, offer motives, limit possibilities or make certain actions more likely.' },
      { t: 'key', text: 'We can recognise that an agent is subject to influences without concluding at once that the whole of their action is completely determined by them.' },
      { t: 'p', text: 'When someone has reasons to take a certain path, we understand why that possibility appeals to them. In the button scenario, those reasons are removed. What remains is the act of deciding itself.' },
      { t: 'p', text: 'My hypothesis is that there may be a dimension of choice that depends on the agent as an agent, and not only on the prior conditions that influence them. The question is whether external and internal factors necessarily exhaust the explanation of the ability to choose. This distinction does not prove a real separation between the agent and the processes that make them up. It states precisely the question that needs investigating.' },
      { t: 'h', text: 'VI. Chance is not choice' },
      { t: 'p', text: 'If no prior condition fixes the side, two readings are possible.' },
      { t: 'sub', text: 'The indeterministic reading' },
      { t: 'p', text: 'The choice of a button could happen without prior conditions making that alternative inevitable. The agent could choose the left or the right without either possibility being fixed in advance. But this description does not say how the choice happens. If the result is produced only by a random process, we still need to explain in what sense the agent controls the decision. Indeterminacy may allow for genuine alternatives, but on its own it does not demonstrate free will.' },
      { t: 'sub', text: 'The agent as the cause' },
      { t: 'p', text: 'The second reading holds that the agent makes the choice as the causal origin of the action. This view is close to what philosophy calls agent causation. The decision would not be an uncaused event. It would have a cause: the agent. The difference is that the agent’s action would not be entirely determined by a chain of prior events. The agent would choose a button not because a prior preference made it inevitable, but because they exercise their own ability to act.' },
      { t: 'p', text: 'To keep these ideas apart, I distinguish three concepts:' },
      { t: 'ul', items: [
        'Determination: the decision follows necessarily from prior conditions.',
        'Indeterminacy: prior conditions do not necessarily fix a single result.',
        'Agent freedom: the agent has some kind of control or authorship over the action they perform.'
      ] },
      { t: 'p', text: 'The mere absence of determination is not freedom. A random event can be undetermined without being a free choice. A small variation of the experiment shows the difference.' },
      { t: 'p', text: 'Imagine that, at the moment the person is ready to choose, a mechanism draws one of the sides at random and moves their hand to the matching button. Fully aware, they watch their own hand press it. Could we say they chose?' },
      { t: 'p', text: 'In my view, no. Even if the draw were genuinely undetermined, the decision about the side would have escaped the person’s control. The same would hold if the draw took place inside their brain, without their participation.' },
      { t: 'p', text: 'In the original experiment, when I grant that the person chooses, I attribute to them the ability to decide which of the two movements they will make. That premise of authorship is what leads me to the reading of agent causation. What this reading still has to answer is how the agent exercises this power, and why the specific action is not merely arbitrary.' },
      { t: 'h', text: 'VII. Two objections' },
      { t: 'sub', text: 'There are causes we do not know' },
      { t: 'p', text: 'One objection says that, even without conscious reasons to choose either button, the brain keeps working according to biological and physical processes. Tiny differences in brain activity could decide the selection. The agent might believe they chose freely while the decision was produced by events they know nothing about.' },
      { t: 'p', text: 'The objection matters for real situations. But my experiment sets a stricter hypothetical condition. I am not only removing conscious preferences. I am also removing any prior condition that specifically determines which alternative will be chosen. An explanation based on prior biological predispositions would therefore contradict one of the premises of the experiment itself.' },
      { t: 'p', text: 'Simply stating that there must be a prior determination does not answer the question within the conditions that were set. A determinist can, however, question whether those conditions are coherent at all, that is, whether a functioning agent could survive the proposed removal. That objection is not automatically invalid, and it leads to the next one.' },
      { t: 'sub', text: 'The scenario is impossible' },
      { t: 'p', text: 'The scenario is extremely unlikely in the real world, and perhaps physically impossible. Human beings have histories, biological structures, memories, experiences and psychological dispositions. Even when two alternatives seem equivalent, internal differences can influence behaviour.' },
      { t: 'p', text: 'But a thought experiment does not need to reproduce an empirically likely situation. It investigates the conceptual consequences of a hypothesis. Mine sets a limit case.' },
      { t: 'key', text: 'If we remove every condition that would determine a particular alternative, can we still conceive of an agent able to choose?' },
      { t: 'p', text: 'If the answer is yes, we need to investigate how such a choice is possible. If the answer is no, we need to explain why determination would be a necessary condition for choice itself. I acknowledge that defining the absence of determination hypothetically is not enough to show that a choice under those conditions is possible. Whether the agent described is coherent is a central part of the debate.' },
      { t: 'h', text: 'VIII. The dilemma in logical form' },
      { t: 'p', text: 'The argument can be laid out as follows.' },
      { t: 'ul', items: [
        'Premise 1: an agent faces two physically equivalent alternatives, A and B.',
        'Premise 2: neither alternative has features or consequences that justify a specific preference.',
        'Premise 3: the agent has no psychological or emotional preferences, and no prior dispositions, that favour A or B.',
        'Premise 4: in the hypothetical scenario, no prior condition specifically determines which alternative will be selected.',
        'Premise 5: the scientist orders the agent to press one of the buttons and injects a substance that makes the choice inevitable, removes impulsiveness and hurry, and keeps the ability to deliberate calmly.',
        'Premise 6: we grant, for the experiment, that the agent decides which button to press and carries out that decision intentionally.'
      ] },
      { t: 'p', text: 'From these premises comes the question:' },
      { t: 'key', text: 'How does the agent select A or B when no prior condition determines the selection of either?' },
      { t: 'p', text: 'There are three main answers to examine.' },
      { t: 'sub', text: 'Hypothesis A: necessary determination' },
      { t: 'p', text: 'Choice would only be possible if some determining causal process existed. The determinist could then argue that the scenario is impossible, or that its premises do not describe a real agent.' },
      { t: 'sub', text: 'Hypothesis B: impersonal indeterminacy' },
      { t: 'p', text: 'An alternative could be selected by a non-deterministic process, without that meaning the agent controls the result.' },
      { t: 'sub', text: 'Hypothesis C: agent causation' },
      { t: 'p', text: 'The agent could exercise a causal power that produces a specific choice without it being entirely predetermined by prior conditions.' },
      { t: 'p', text: 'The purpose of the dilemma is to examine these possibilities and, in particular, to question whether the first must be true without further grounds. Premise 6, the authorship of the choice, is what leads me to defend hypothesis C. Whoever rejects it can accept that a button will be pressed and still ask whether, under these conditions, anyone would be able to choose it.' },
      { t: 'h', text: 'IX. Freedom outside the room' },
      { t: 'p', text: 'When the person leaves the room, they meet again exactly what we removed from the experiment. They have a history, have acquired habits and live among people who, since childhood, have taught them what they should do. What freedom could they keep in the face of all this?' },
      { t: 'p', text: 'Imagine someone who, since childhood, was taught never to contradict an authority. When given an order, they obey at once. If we ask why they obeyed, they may not even understand the question. It never occurred to them that they could act otherwise.' },
      { t: 'p', text: 'Now suppose this person gets into the habit of asking a question before obeying: what reason do I have to follow this order? At first they may obey as they always did. Over time they may learn to ask for a justification, to examine the consequences of the order and, on some occasions, to refuse it.' },
      { t: 'p', text: 'What happened to the upbringing they received? It is still there. They may even feel the same discomfort when they contradict an authority. But what used to be enough to make them obey may now weigh on their decision without settling the result.' },
      { t: 'p', text: 'My hypothesis is that some external factors determine only part of our conduct. Through reflection we can weaken some of their effects, suppress others, and reduce to mere influences what once governed our responses.' },
      { t: 'p', text: 'The habit of questioning may itself have been taught by someone else. I grant, then, that the social environment can both restrict and widen a person’s autonomy. The question is whether, by learning to question an order, they begin to decide for themselves, or whether a new chain of causes begins to determine their conduct. This is where the discussion of practical freedom returns to the metaphysical problem of the two buttons.' },
      { t: 'h', text: 'X. Conclusion: the hard problem of determinism' },
      { t: 'p', text: 'Let us return to the room. The scientist knows the person will press one of the buttons. Suppose that, after calm reflection, they press the left one. To what extent did the scientist determine what just happened?' },
      { t: 'p', text: 'He could rightly say that he led the person to choose. Could he, for the same reason, claim that he led them to choose the left button? If they had pressed the right one, they would have obeyed exactly the same order and satisfied exactly the same desire.' },
      { t: 'p', text: 'We granted that no prior condition fixed the side and that it was the person who decided between the two alternatives. Once these premises are accepted, only one answer remains. The agent made a choice without the content of the decision being predetermined. In that sense, they made a free choice.' },
      { t: 'key', text: 'It is in this ability to determine, by oneself, which of the possibilities becomes real that I recognise free will.' },
      { t: 'p', text: 'If human beings have this ability, it is enough that they exercise it once for us to conclude that free will exists. There is no need to claim that all our choices are free.' },
      { t: 'p', text: 'I hold that we have this ability. What remains open is whether the authorship I attribute to the person in the room also holds in concrete human decisions. The experiment shows what a free choice would be. That this ability exists in us is the philosophical thesis I propose.' },
      { t: 'p', text: 'Outside the room, we will rarely find two paths that are truly indifferent to us. Still, if we can examine the motives that incline us toward one of them, question them and even go against them, we may ask how far the power of those motives over us really reaches.' },
      { t: 'key', text: 'Where does the determination of circumstances end and the decision of the agent begin?' },
      { t: 'p', text: 'This, in my view, is the Hard Problem of Determinism.' },
      { t: 'note', text: 'An original philosophical proposal by Foxice.' },
      { t: 'note', text: 'A conceptual note: the originality of the name and of the specific formulation of the experiment does not imply that its philosophical problems are new. The relationship between indifferent alternatives, determination, indeterminacy and agent causation is already part of historical discussions about free will.' }
    ]
  },

  {
    id: 'manifesto',
    sticker: { kind: 'translated', label: 'Human made, translated with AI', note: 'Written by Foxice. Translated into English with Claude Opus 5.5.', ai: 'AI used for translation: Claude Opus 5.5.', tag: 'translated with AI' },
    title: 'The AI Manifesto',
    short: 'The AI Manifesto',
    kicker: 'In progress',
    cats: ['ai'],
    year: 'soon',
    ask: 'If AI is considered a threat, what truly makes it a threat?',
    blurb: 'AI is not inherently dangerous. It is a product of the systems around it, and the real danger is who controls it. Still being written, so it stays sealed for now.',
    subtitle: 'An analysis of society, capitalism and their relationship with artificial intelligence, and a proposal called Automatism',
    cover: { base: '#7e2a22', deep: '#561b16', ink: '#f6e3c6', accent: '#e7a25a', art: 'robot' },
    locked: true
  }
];

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'philosophy', label: 'Philosophy' },
  { id: 'theology', label: 'Theology' },
  { id: 'gender', label: 'Gender' },
  { id: 'ai', label: 'AI' }
];

Object.assign(window.Fox, { BOOKS, CATEGORIES });
})();
