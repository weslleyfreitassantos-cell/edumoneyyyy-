-- Original curriculum expansion for the six V3/V4 courses.
-- Historical course rows and lesson/exercise IDs are intentionally untouched.
-- New material remains STAGING and keeps the established review requirements.

create temporary table _tec_idiomas_expansion (
  course_code text not null,
  unit_id text primary key,
  unit_position integer not null,
  unit_title text not null,
  unit_description text not null,
  lesson_id text not null unique,
  lesson_title text not null,
  introduction text not null,
  exercises jsonb not null
) on commit drop;

insert into _tec_idiomas_expansion values
('TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION','en-v2x-unit-5',5,'Plan B: chegando ao destino','Resolva imprevistos de transporte e peça ajuda com clareza.','en-v2x-u5-l1','A conexão mudou','Vocabulário: platform (plataforma), delay (atraso), connection (conexão), luggage (bagagem), nearby (perto). Diálogo: “Excuse me, has the platform changed?” “Yes, platform four. Your connection is delayed, so you have time to collect your luggage.” Maya confirma a plataforma, entende o aviso e pede orientação sem perder a calma.',
jsonb_build_array(
  (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha a resposta que resolve a situação.','prompt','The screen says “Platform 4”. Where should Maya go?','options',jsonb_build_array('To platform four.','To the hotel restaurant.','To the airport exit.'),'accepted_answers',jsonb_build_array('To platform four.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('To platform four.')),'explanation','A informação da tela indica a plataforma quatro.','skill_code','travel_reading','difficulty_level',2)),
  (jsonb_build_object('type','LISTENING','instruction','Ouça e identifique a informação principal.','prompt','What happened to the connection?','audio_text','Your connection is delayed by twenty minutes.','accepted_answers',jsonb_build_array('It is delayed.','The connection is delayed.','It is delayed by twenty minutes.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('It is delayed.','The connection is delayed.','It is delayed by twenty minutes.')),'explanation','Delayed significa que algo está atrasado.','skill_code','travel_listening','difficulty_level',2,'dialogue_speaker','Station agent','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Station agent','text','Your connection is delayed by twenty minutes.')))),
  (jsonb_build_object('type','MATCHING','instruction','Associe cada palavra ao significado.','prompt','Vocabulário de viagem','left_items',jsonb_build_array('platform','delay','luggage','nearby'),'right_items',jsonb_build_array('bagagem','perto','plataforma','atraso'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('platform','plataforma','delay','atraso','luggage','bagagem','nearby','perto')),'explanation','Reconhecer essas palavras ajuda a entender avisos e pedir orientação.','skill_code','travel_vocabulary','difficulty_level',2)),
  (jsonb_build_object('type','WORD_ORDER','instruction','Monte a pergunta educada.','prompt','“A plataforma mudou?”','word_bank',jsonb_build_array('the','changed?','Has','platform'),'accepted_answers',jsonb_build_array('Has the platform changed?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Has the platform changed?')),'explanation','Em perguntas no present perfect, Has vem antes do sujeito.','skill_code','travel_questions','difficulty_level',3)),
  (jsonb_build_object('type','TRANSLATION','instruction','Escreva a frase em inglês.','prompt','Minha conexão está atrasada.','accepted_answers',jsonb_build_array('My connection is delayed.','My connection is late.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('My connection is delayed.','My connection is late.')),'explanation','Delayed é a expressão comum para informar atraso de transporte.','skill_code','travel_writing','difficulty_level',2)),
  (jsonb_build_object('type','FILL_BLANK','instruction','Complete a pergunta com a palavra adequada.','prompt','Could you tell me which ___ is nearby?','options',jsonb_build_array('platform','luggage','delay'),'accepted_answers',jsonb_build_array('platform'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('platform')),'explanation','Which platform pergunta qual plataforma; nearby significa perto.','skill_code','travel_vocabulary','difficulty_level',2)),
  (jsonb_build_object('type','SPEAKING','instruction','Leia em voz alta ou digite a frase.','prompt','Excuse me, could you help me find platform four?','audio_text','Excuse me, could you help me find platform four?','accepted_answers',jsonb_build_array('Excuse me, could you help me find platform four?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Excuse me, could you help me find platform four?')),'explanation','A frase combina uma abertura educada com um pedido específico.','skill_code','travel_speaking','difficulty_level',3)))),
('TEC_SPANISH_FOUNDATIONS_V1','es-v1-unit-3',3,'En la biblioteca','Peça informações, localize materiais e combine um horário de estudo.','es-v1-u3-l1','Buscamos un libro','Vocabulário: estantería (estante), préstamo (empréstimo), devolver (devolver), cerca (perto), horario (horário). Diálogo: “Perdona, ¿dónde está la sección de historia?” “Al fondo, junto a la ventana.” Lucía encontra o livro, pergunta pelo prazo de empréstimo e combina estudar com seu colega depois da aula.',
jsonb_build_array(
  (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha a informação correta.','prompt','¿Dónde está la sección de historia?','options',jsonb_build_array('Al fondo, junto a la ventana.','En la estación, frente al autobús.','En casa, debajo de la mesa.'),'accepted_answers',jsonb_build_array('Al fondo, junto a la ventana.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Al fondo, junto a la ventana.')),'explanation','Al fondo indica que fica no final; junto a la ventana, perto da janela.','skill_code','biblioteca_reading','difficulty_level',2)),
  (jsonb_build_object('type','LISTENING','instruction','Ouça e responda.','prompt','¿Qué debe hacer Lucía con el libro el lunes?','audio_text','Lucía debe devolver el libro el lunes.','accepted_answers',jsonb_build_array('Devolver el libro.','Debe devolverlo.','Entregar el libro el lunes.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Devolver el libro.','Debe devolverlo.','Entregar el libro el lunes.')),'explanation','Devolver significa entregar de nuevo algo que se tomó prestado.','skill_code','biblioteca_listening','difficulty_level',2,'dialogue_speaker','Bibliotecaria','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Bibliotecaria','text','Debes devolver el libro el lunes.')))),
  (jsonb_build_object('type','MATCHING','instruction','Associe as palavras ao significado.','prompt','En la biblioteca','left_items',jsonb_build_array('estantería','préstamo','devolver','horario'),'right_items',jsonb_build_array('horário','devolver','empréstimo','estante'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('estantería','estante','préstamo','empréstimo','devolver','devolver','horario','horário')),'explanation','As palavras aparecem no diálogo sobre encontrar e emprestar um livro.','skill_code','biblioteca_vocabulary','difficulty_level',2)),
  (jsonb_build_object('type','WORD_ORDER','instruction','Monte a pergunta completa.','prompt','“Onde está a seção de história?”','word_bank',jsonb_build_array('la','está','¿Dónde','historia?','de','sección'),'accepted_answers',jsonb_build_array('¿Dónde está la sección de historia?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('¿Dónde está la sección de historia?')),'explanation','A pergunta começa com ¿Dónde está...?','skill_code','biblioteca_questions','difficulty_level',2)),
  (jsonb_build_object('type','TRANSLATION','instruction','Escreva em espanhol.','prompt','A biblioteca fica perto da escola.','accepted_answers',jsonb_build_array('La biblioteca está cerca de la escuela.','La biblioteca queda cerca de la escuela.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('La biblioteca está cerca de la escuela.','La biblioteca queda cerca de la escuela.')),'explanation','Cerca de significa perto de.','skill_code','biblioteca_writing','difficulty_level',2)),
  (jsonb_build_object('type','FILL_BLANK','instruction','Complete com o verbo adequado.','prompt','Tengo que ___ el libro el lunes.','options',jsonb_build_array('devolver','estantería','préstamo'),'accepted_answers',jsonb_build_array('devolver'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('devolver')),'explanation','Depois de tener que usamos o infinitivo devolver.','skill_code','biblioteca_grammar','difficulty_level',3)),
  (jsonb_build_object('type','SPEAKING','instruction','Pratique a pergunta em voz alta ou por escrito.','prompt','Perdona, ¿puedes ayudarme a encontrar este libro?','audio_text','Perdona, ¿puedes ayudarme a encontrar este libro?','accepted_answers',jsonb_build_array('Perdona, ¿puedes ayudarme a encontrar este libro?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Perdona, ¿puedes ayudarme a encontrar este libro?')),'explanation','Perdona inicia um pedido informal e educado.','skill_code','biblioteca_speaking','difficulty_level',3)))),
('TEC_KOREAN_FOUNDATIONS_V1','ko-v1-unit-3',3,'학교에서 만나요','Use saudações, locais da escola e horários em uma conversa curta.','ko-v1-u3-l1','도서관에서 공부해요','Vocabulário: 학교 (escola), 도서관 (biblioteca), 책 (livro), 오늘 (hoje), 같이 (juntos). Diálogo: “오늘 도서관에서 공부해요?” “네, 수업 후에 같이 공부해요.” Minji combina estudar na biblioteca depois da aula. Leia as expressões em Hangul e use a tradução como apoio; a ordem básica da frase coreana coloca o verbo no final.',
jsonb_build_array(
  (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha o significado correto.','prompt','도서관은 무슨 뜻이에요?','options',jsonb_build_array('Biblioteca','Estação','Restaurante'),'accepted_answers',jsonb_build_array('Biblioteca'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Biblioteca')),'explanation','도서관 (doseogwan) significa biblioteca.','skill_code','school_vocabulary','difficulty_level',1)),
  (jsonb_build_object('type','LISTENING','instruction','Ouça e escolha a resposta.','prompt','Quando vão estudar juntos?','options',jsonb_build_array('Depois da aula','Antes do café da manhã','Amanhã à noite'),'audio_text','수업 후에 같이 공부해요.','accepted_answers',jsonb_build_array('Depois da aula'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Depois da aula')),'explanation','수업 후에 significa depois da aula.','skill_code','school_listening','difficulty_level',2,'dialogue_speaker','Minji','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Minji','text','오늘 도서관에서 공부해요?'),jsonb_build_object('speaker','Jisoo','text','네, 수업 후에 같이 공부해요.')))),
  (jsonb_build_object('type','MATCHING','instruction','Associe cada expressão ao significado.','prompt','학교 어휘','left_items',jsonb_build_array('학교','도서관','책','오늘'),'right_items',jsonb_build_array('hoje','livro','escola','biblioteca'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('학교','escola','도서관','biblioteca','책','livro','오늘','hoje')),'explanation','Reconheça as palavras-chave da conversa antes de formar uma frase.','skill_code','school_vocabulary','difficulty_level',1)),
  (jsonb_build_object('type','WORD_ORDER','instruction','Organize os blocos coreanos.','prompt','Monte “Estudo na biblioteca.”','word_bank',jsonb_build_array('도서관에서','공부해요.','저는'),'accepted_answers',jsonb_build_array('저는 도서관에서 공부해요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('저는 도서관에서 공부해요.')),'explanation','Em coreano, o verbo 공부해요 fica no final da frase.','skill_code','school_sentence_order','difficulty_level',2)),
  (jsonb_build_object('type','TRANSLATION','instruction','Escreva em coreano usando os blocos conhecidos.','prompt','Hoje estudamos juntos.','accepted_answers',jsonb_build_array('오늘 같이 공부해요.','오늘 함께 공부해요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('오늘 같이 공부해요.','오늘 함께 공부해요.')),'explanation','오늘 significa hoje; 같이 e 함께 significam juntos.','skill_code','school_writing','difficulty_level',2)),
  (jsonb_build_object('type','FILL_BLANK','instruction','Escolha a palavra que completa a frase.','prompt','저는 ___에서 책을 읽어요. (biblioteca)','options',jsonb_build_array('도서관','오늘','같이'),'accepted_answers',jsonb_build_array('도서관'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('도서관')),'explanation','에서 marca o local em que a ação acontece.','skill_code','school_particles','difficulty_level',2)),
  (jsonb_build_object('type','SPEAKING','instruction','Leia em voz alta ou digite a expressão.','prompt','수업 후에 같이 공부해요.','audio_text','수업 후에 같이 공부해요.','accepted_answers',jsonb_build_array('수업 후에 같이 공부해요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('수업 후에 같이 공부해요.')),'explanation','A frase significa “Vamos estudar juntos depois da aula”.','skill_code','school_speaking','difficulty_level',2)))),
('TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER','en-v4-unit-5',5,'My classroom','Name classroom objects, ask for help, and give simple directions.','en-v4-u5-l1','Where is my notebook?','Words: notebook (caderno), pencil (lápis), desk (carteira), under (embaixo), beside (ao lado). Mini-story: Sam cannot find his notebook before class. Ava asks, “Is it under your desk?” They look together and find it beside the blue pencil case. Practice “Where is...?”, “It is...” and polite “Can you help me?”',
jsonb_build_array(
  (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Choose the correct answer.','prompt','Where is Sam’s notebook?','options',jsonb_build_array('Beside the pencil case.','Inside the teacher’s bag.','Under the library stairs.'),'accepted_answers',jsonb_build_array('Beside the pencil case.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Beside the pencil case.')),'explanation','The story says the notebook is beside the blue pencil case.','skill_code','classroom_reading','difficulty_level',1)),
  (jsonb_build_object('type','LISTENING','instruction','Listen and choose the object.','prompt','What does Ava ask about?','options',jsonb_build_array('A notebook','A window','A bus'),'audio_text','Is your notebook under the desk?','accepted_answers',jsonb_build_array('A notebook'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('A notebook')),'explanation','Notebook means caderno.','skill_code','classroom_listening','difficulty_level',1,'dialogue_speaker','Ava','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Ava','text','Is your notebook under the desk?')))),
  (jsonb_build_object('type','MATCHING','instruction','Match each word with its meaning.','prompt','Classroom words','left_items',jsonb_build_array('notebook','pencil','desk','under'),'right_items',jsonb_build_array('embaixo','carteira','lápis','caderno'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('notebook','caderno','pencil','lápis','desk','carteira','under','embaixo')),'explanation','These words help you describe objects and their locations.','skill_code','classroom_vocabulary','difficulty_level',1)),
  (jsonb_build_object('type','WORD_ORDER','instruction','Put the words in order.','prompt','“Meu caderno está embaixo da carteira.”','word_bank',jsonb_build_array('desk.','the','under','is','notebook','My'),'accepted_answers',jsonb_build_array('My notebook is under the desk.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('My notebook is under the desk.')),'explanation','Use subject + is + location to describe where something is.','skill_code','classroom_sentence_order','difficulty_level',2)),
  (jsonb_build_object('type','TRANSLATION','instruction','Write the phrase in English.','prompt','Você pode me ajudar?','accepted_answers',jsonb_build_array('Can you help me?','Could you help me?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Can you help me?','Could you help me?')),'explanation','Can you help me? is a simple, polite request.','skill_code','classroom_writing','difficulty_level',1)))),
('TEC_SPANISH_FOUNDATIONS_V2_BEGINNER','es-v2b-unit-5',5,'Mi aula','Nomeie objetos, pergunte onde estão e peça ajuda com educação.','es-v2b-u5-l1','¿Dónde está mi cuaderno?','Palabras: cuaderno (caderno), lápiz (lápis), mesa (mesa/carteira), debajo (embaixo), al lado (ao lado). Historia: Antes de la clase, Sofía no encuentra su cuaderno. Mateo pregunta: “¿Está debajo de la mesa?” Lo buscan juntos y lo encuentran al lado del estuche verde. Pratique “¿Dónde está...?”, “Está...” e o pedido “¿Puedes ayudarme?”.',
jsonb_build_array(
  (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha a resposta correta.','prompt','¿Dónde está el cuaderno de Sofía?','options',jsonb_build_array('Al lado del estuche verde.','En el autobús, junto a la puerta.','Debajo de la biblioteca.'),'accepted_answers',jsonb_build_array('Al lado del estuche verde.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Al lado del estuche verde.')),'explanation','A história diz que o caderno está ao lado do estojo verde.','skill_code','classroom_reading','difficulty_level',1)),
  (jsonb_build_object('type','LISTENING','instruction','Ouça e escolha o objeto mencionado.','prompt','¿Qué objeto está buscando Sofía?','options',jsonb_build_array('Un cuaderno','Una ventana','Un autobús'),'audio_text','Estoy buscando mi cuaderno.','accepted_answers',jsonb_build_array('Un cuaderno'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Un cuaderno')),'explanation','Cuaderno significa caderno.','skill_code','classroom_listening','difficulty_level',1,'dialogue_speaker','Sofía','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Sofía','text','Estoy buscando mi cuaderno.'),jsonb_build_object('speaker','Mateo','text','¿Está debajo de la mesa?')))),
  (jsonb_build_object('type','MATCHING','instruction','Associe cada palavra ao significado.','prompt','Objetos del aula','left_items',jsonb_build_array('cuaderno','lápiz','mesa','debajo'),'right_items',jsonb_build_array('embaixo','mesa/carteira','lápis','caderno'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('cuaderno','caderno','lápiz','lápis','mesa','mesa/carteira','debajo','embaixo')),'explanation','Essas palavras ajudam a identificar objetos e localizações.','skill_code','classroom_vocabulary','difficulty_level',1)),
  (jsonb_build_object('type','WORD_ORDER','instruction','Organize as palavras em espanhol.','prompt','“Meu caderno está embaixo da mesa.”','word_bank',jsonb_build_array('mesa.','la','debajo','está','cuaderno','Mi'),'accepted_answers',jsonb_build_array('Mi cuaderno está debajo de la mesa.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Mi cuaderno está debajo de la mesa.')),'explanation','Debajo de indica que algo está embaixo de outra coisa.','skill_code','classroom_sentence_order','difficulty_level',2)),
  (jsonb_build_object('type','TRANSLATION','instruction','Escreva em espanhol.','prompt','Você pode me ajudar?','accepted_answers',jsonb_build_array('¿Puedes ayudarme?','¿Me puedes ayudar?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('¿Puedes ayudarme?','¿Me puedes ayudar?')),'explanation','As duas ordens são naturais para um pedido simples.','skill_code','classroom_writing','difficulty_level',1)))),
('TEC_KOREAN_FOUNDATIONS_V2_BEGINNER','ko-v2b-unit-5',5,'교실에서','Reconheça objetos da sala de aula e combine uma ação simples.','ko-v2b-u5-l1','연필과 책','단어: 연필 (lápis), 책 (livro), 책상 (carteira/mesa), 여기 (aqui), 있어요 (está/existe, forma educada). Diálogo: “연필이 어디에 있어요?” “책상 위에 있어요.” Jina encontra o lápis sobre a carteira e empresta o livro ao colega. Observe que 위에 indica “sobre” e 있어요 conclui a frase.',
jsonb_build_array(
  (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha o significado de 책.','prompt','책은 무슨 뜻이에요?','options',jsonb_build_array('Livro','Lápis','Sala de aula'),'accepted_answers',jsonb_build_array('Livro'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Livro')),'explanation','책 (chaek) significa livro.','skill_code','classroom_vocabulary','difficulty_level',1)),
  (jsonb_build_object('type','LISTENING','instruction','Ouça e escolha onde está o lápis.','prompt','연필이 어디에 있어요?','options',jsonb_build_array('Sobre a carteira','Debaixo da cadeira','Na biblioteca'),'audio_text','책상 위에 있어요.','accepted_answers',jsonb_build_array('Sobre a carteira'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Sobre a carteira')),'explanation','책상 위에 significa sobre a carteira/mesa.','skill_code','classroom_listening','difficulty_level',2,'dialogue_speaker','Jina','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Jina','text','연필이 어디에 있어요?'),jsonb_build_object('speaker','Minho','text','책상 위에 있어요.')))),
  (jsonb_build_object('type','MATCHING','instruction','Associe as palavras coreanas aos significados.','prompt','교실 단어','left_items',jsonb_build_array('연필','책','책상','여기'),'right_items',jsonb_build_array('aqui','carteira/mesa','livro','lápis'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('연필','lápis','책','livro','책상','carteira/mesa','여기','aqui')),'explanation','Pratique o vocabulário antes de reler o diálogo.','skill_code','classroom_vocabulary','difficulty_level',1)),
  (jsonb_build_object('type','WORD_ORDER','instruction','Organize os blocos para formar a frase.','prompt','“O livro está sobre a carteira.”','word_bank',jsonb_build_array('있어요.','책상','책이','위에'),'accepted_answers',jsonb_build_array('책이 책상 위에 있어요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('책이 책상 위에 있어요.')),'explanation','O verbo 있어요 vem no final; 위에 indica posição sobre algo.','skill_code','classroom_sentence_order','difficulty_level',2)),
  (jsonb_build_object('type','TRANSLATION','instruction','Escreva em coreano.','prompt','O lápis está aqui.','accepted_answers',jsonb_build_array('연필이 여기 있어요.','연필은 여기 있어요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('연필이 여기 있어요.','연필은 여기 있어요.')),'explanation','이/은 marca o tópico ou sujeito; 여기 significa aqui.','skill_code','classroom_writing','difficulty_level',2))));

insert into public.tec_english_units
  (id, course_code, position, title, description, content_version, author, publication_status, review_status)
select unit_id, course_code, unit_position, unit_title, unit_description, 1,
       'Equipe de conteúdo Tec Escola', 'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'
  from _tec_idiomas_expansion
on conflict (id) do nothing;

insert into public.tec_english_lessons
  (id, unit_id, position, title, introduction, xp_reward, content_version, author, publication_status, review_status)
select lesson_id, unit_id, 1, lesson_title, introduction, 30, 1,
       'Equipe de conteúdo Tec Escola', 'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'
  from _tec_idiomas_expansion
on conflict (id) do nothing;

insert into public.tec_english_exercises
  (id, lesson_id, position, exercise_type, instruction, prompt, options, word_bank,
   left_items, right_items, audio_text, accepted_answers, answer_key, explanation,
   content_version, author, publication_status, review_status, skill_code,
   difficulty_level, dialogue_speaker, dialogue_context)
select expansion.lesson_id || '-e' || item.position::text,
       expansion.lesson_id, item.position::integer, exercise.type, exercise.instruction,
       exercise.prompt, coalesce(exercise.options, '[]'::jsonb), coalesce(exercise.word_bank, '[]'::jsonb),
       coalesce(exercise.left_items, '[]'::jsonb), coalesce(exercise.right_items, '[]'::jsonb),
       exercise.audio_text, coalesce(exercise.accepted_answers, '[]'::jsonb),
       coalesce(exercise.answer_key, '{}'::jsonb), exercise.explanation, 1,
       'Equipe de conteúdo Tec Escola', 'STAGING', 'PEDAGOGICAL_REVIEW_PENDING',
       exercise.skill_code, exercise.difficulty_level, exercise.dialogue_speaker,
       coalesce(exercise.dialogue_context, '[]'::jsonb)
  from _tec_idiomas_expansion expansion
 cross join lateral jsonb_array_elements(expansion.exercises) with ordinality as item(value, position)
 cross join lateral jsonb_to_record(item.value) as exercise(
   type text, instruction text, prompt text, options jsonb,
   word_bank jsonb, left_items jsonb, right_items jsonb, audio_text text,
   accepted_answers jsonb, answer_key jsonb, explanation text, skill_code text,
   difficulty_level integer, dialogue_speaker text, dialogue_context jsonb
 )
on conflict (id) do nothing;

-- V4 uses a content-derived manifest; refresh it only after the new rows exist.
update private.tec_idiomas_v4_content_manifest manifest
   set content_fingerprint = private.tec_english_course_fingerprint(manifest.course_code, manifest.content_version)
 where manifest.course_code in (
   'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',
   'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER',
   'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER'
 );

create or replace function private.tec_idiomas_v3_course_content_eligible(p_course_code text, p_content_version integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tec_english_courses course
    where course.course_code = p_course_code and course.content_version = p_content_version
      and private.tec_idiomas_v3_course_version_allowed(course.course_code, course.content_version)
      and not course.is_test_fixture and course.publication_status in ('STAGING', 'PUBLISHED')
      and case course.course_code
        when 'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION' then
          (select count(*) = 5 from public.tec_english_units unit where unit.course_code = course.course_code)
          and (select count(*) = 17 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and (select count(*) = 119 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
        when 'TEC_SPANISH_FOUNDATIONS_V1' then
          (select count(*) = 3 from public.tec_english_units unit where unit.course_code = course.course_code)
          and (select count(*) = 9 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and (select count(*) = 63 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
        when 'TEC_KOREAN_FOUNDATIONS_V1' then
          (select count(*) = 3 from public.tec_english_units unit where unit.course_code = course.course_code)
          and (select count(*) = 9 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and (select count(*) = 63 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
        when 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER' then
          (select count(*) = 5 from public.tec_english_units unit where unit.course_code = course.course_code)
          and (select count(*) = 17 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and (select count(*) = 81 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and private.tec_idiomas_v4_manifest_matches(course.course_code, course.content_version)
        when 'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER' then
          (select count(*) = 5 from public.tec_english_units unit where unit.course_code = course.course_code)
          and (select count(*) = 17 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and (select count(*) = 81 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and private.tec_idiomas_v4_manifest_matches(course.course_code, course.content_version)
        when 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER' then
          (select count(*) = 5 from public.tec_english_units unit where unit.course_code = course.course_code)
          and (select count(*) = 17 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and (select count(*) = 77 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code)
          and private.tec_idiomas_v4_manifest_matches(course.course_code, course.content_version)
        else false
      end
      and not exists (select 1 from public.tec_english_units unit where unit.course_code = course.course_code
        and (unit.content_version <> course.content_version or unit.publication_status not in ('STAGING', 'PUBLISHED')))
      and not exists (select 1 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id
        where unit.course_code = course.course_code and (lesson.content_version <> course.content_version or lesson.publication_status not in ('STAGING', 'PUBLISHED')))
      and not exists (select 1 from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id
        where unit.course_code = course.course_code and (exercise.content_version <> course.content_version or exercise.publication_status not in ('STAGING', 'PUBLISHED') or exercise.skill_code is null or exercise.difficulty_level not between 1 and 5))
      and not exists (select 1 from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id left join public.tec_english_exercises exercise on exercise.lesson_id = lesson.id
        where unit.course_code = course.course_code group by lesson.id having
          case when course.course_code in ('TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION','TEC_SPANISH_FOUNDATIONS_V1','TEC_KOREAN_FOUNDATIONS_V1') then count(exercise.id) <> 7
               else count(exercise.id) not between 4 and 5 end));
$$;
revoke all on function private.tec_idiomas_v3_course_content_eligible(text, integer) from public, anon, authenticated;

do $$
begin
  if exists (
    select 1 from _tec_idiomas_expansion expansion
    where not exists (select 1 from public.tec_english_units unit where unit.id = expansion.unit_id and unit.course_code = expansion.course_code and unit.publication_status = 'STAGING' and unit.review_status = 'PEDAGOGICAL_REVIEW_PENDING')
       or not exists (select 1 from public.tec_english_lessons lesson where lesson.id = expansion.lesson_id and lesson.unit_id = expansion.unit_id and lesson.publication_status = 'STAGING' and lesson.review_status = 'PEDAGOGICAL_REVIEW_PENDING')
       or (select count(*) from public.tec_english_exercises exercise where exercise.lesson_id = expansion.lesson_id and exercise.publication_status = 'STAGING' and exercise.review_status = 'PEDAGOGICAL_REVIEW_PENDING') <> jsonb_array_length(expansion.exercises)
  ) then raise exception 'TEC_IDIOMAS_CURRICULUM_EXPANSION_INTEGRITY_FAILED'; end if;
end $$;
