-- Second original lesson in each V3/V4 course track; all content remains staged.
create temporary table _tec_idiomas_followup (
  course_code text not null,
  unit_id text not null,
  lesson_id text primary key,
  title text not null,
  introduction text not null,
  exercises jsonb not null
) on commit drop;

insert into _tec_idiomas_followup values
('TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION','en-v2x-unit-5','en-v2x-u5-l2','The next available train','Vocabulary: refund (reembolso), receipt (recibo), available (disponível), advice (orientação), to board (embarcar). Dialogue: “I missed the train. Is this ticket refundable?” “Let me check the receipt. The next available train leaves at six.” Maya asks one question at a time, confirms the departure, and thanks the station agent.',
jsonb_build_array(
 (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Choose the answer supported by the dialogue.','prompt','When does the next available train leave?','options',jsonb_build_array('At six.','At four.','Tomorrow morning.'),'accepted_answers',jsonb_build_array('At six.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('At six.')),'explanation','The station agent says the next train leaves at six.','skill_code','travel_reading','difficulty_level',2)),
 (jsonb_build_object('type','LISTENING','instruction','Listen for the key detail.','prompt','What should Maya check?','audio_text','Keep your receipt and ask whether the ticket is refundable.','accepted_answers',jsonb_build_array('Her receipt and refund options.','The receipt.','Whether the ticket is refundable.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Her receipt and refund options.','The receipt.','Whether the ticket is refundable.')),'explanation','The advice mentions keeping the receipt and asking about a refund.','skill_code','travel_listening','difficulty_level',3,'dialogue_speaker','Station agent','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Station agent','text','Keep your receipt and ask whether the ticket is refundable.')))),
 (jsonb_build_object('type','MATCHING','instruction','Match the travel words.','prompt','At the station','left_items',jsonb_build_array('refund','receipt','available','board'),'right_items',jsonb_build_array('embarcar','disponível','recibo','reembolso'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('refund','reembolso','receipt','recibo','available','disponível','board','embarcar')),'explanation','These terms help when a trip changes unexpectedly.','skill_code','travel_vocabulary','difficulty_level',2)),
 (jsonb_build_object('type','WORD_ORDER','instruction','Build the polite question.','prompt','“O próximo trem está disponível?”','word_bank',jsonb_build_array('available?','train','next','the','Is'),'accepted_answers',jsonb_build_array('Is the next train available?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Is the next train available?')),'explanation','Start a yes/no question with Is.','skill_code','travel_questions','difficulty_level',2)),
 (jsonb_build_object('type','TRANSLATION','instruction','Write the question in English.','prompt','A que horas o trem parte?','accepted_answers',jsonb_build_array('What time does the train leave?','When does the train leave?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('What time does the train leave?','When does the train leave?')),'explanation','Use What time or When to ask about a departure.','skill_code','travel_writing','difficulty_level',2)),
 (jsonb_build_object('type','FILL_BLANK','instruction','Complete with the word that means “recibo”.','prompt','Please keep your ___.','options',jsonb_build_array('receipt','refund','platform'),'accepted_answers',jsonb_build_array('receipt'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('receipt')),'explanation','A receipt is proof of a purchase.','skill_code','travel_vocabulary','difficulty_level',2)),
 (jsonb_build_object('type','SPEAKING','instruction','Say or type the sentence.','prompt','Could you tell me when the next train leaves?','audio_text','Could you tell me when the next train leaves?','accepted_answers',jsonb_build_array('Could you tell me when the next train leaves?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Could you tell me when the next train leaves?')),'explanation','This indirect question is a courteous way to ask for information.','skill_code','travel_speaking','difficulty_level',3)))),
('TEC_SPANISH_FOUNDATIONS_V1','es-v1-unit-3','es-v1-u3-l2','Quedamos después de clase','Vocabulario: quedar (combinar/encontrar-se), horario (horário), entrada (entrada), esquina (esquina), temprano (cedo). Diálogo: “¿Quedamos a las cinco?” “Sí. La biblioteca está en la esquina, junto a la entrada del parque.” Lucía confirma a hora e o ponto de encontro; se não entender, pede que repitam mais devagar.',
jsonb_build_array(
 (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha o local combinado.','prompt','¿Dónde está la biblioteca?','options',jsonb_build_array('En la esquina, junto a la entrada del parque.','Dentro de la estación de tren.','Al lado de la playa.'),'accepted_answers',jsonb_build_array('En la esquina, junto a la entrada del parque.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('En la esquina, junto a la entrada del parque.')),'explanation','A fala localiza a biblioteca na esquina, perto da entrada do parque.','skill_code','directions_reading','difficulty_level',2)),
 (jsonb_build_object('type','LISTENING','instruction','Ouça e identifique o horário.','prompt','¿A qué hora quedan?','audio_text','Quedamos a las cinco, junto a la entrada.','accepted_answers',jsonb_build_array('A las cinco.','A las 5.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('A las cinco.','A las 5.')),'explanation','A las cinco indica cinco horas.','skill_code','directions_listening','difficulty_level',2,'dialogue_speaker','Lucía','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Lucía','text','Quedamos a las cinco, junto a la entrada.')))),
 (jsonb_build_object('type','MATCHING','instruction','Associe as expressões aos sentidos.','prompt','Quedamos en la ciudad','left_items',jsonb_build_array('quedar','esquina','entrada','temprano'),'right_items',jsonb_build_array('entrada','combinar/encontrar-se','cedo','esquina'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('quedar','combinar/encontrar-se','esquina','esquina','entrada','entrada','temprano','cedo')),'explanation','O sentido de quedar depende do contexto; aqui indica combinar um encontro.','skill_code','directions_vocabulary','difficulty_level',2)),
 (jsonb_build_object('type','WORD_ORDER','instruction','Monte a pergunta do horário.','prompt','“A que horas nos encontramos?”','word_bank',jsonb_build_array('quedamos?','hora','¿A','qué'),'accepted_answers',jsonb_build_array('¿A qué hora quedamos?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('¿A qué hora quedamos?')),'explanation','A expressão ¿A qué hora...? pergunta o horário.','skill_code','directions_questions','difficulty_level',2)),
 (jsonb_build_object('type','TRANSLATION','instruction','Escreva em espanhol.','prompt','A biblioteca está na esquina.','accepted_answers',jsonb_build_array('La biblioteca está en la esquina.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('La biblioteca está en la esquina.')),'explanation','En la esquina significa na esquina.','skill_code','directions_writing','difficulty_level',2)),
 (jsonb_build_object('type','FILL_BLANK','instruction','Complete com a expressão de lugar.','prompt','La entrada está ___ de la biblioteca. (perto)','options',jsonb_build_array('cerca','temprano','horario'),'accepted_answers',jsonb_build_array('cerca'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('cerca')),'explanation','Cerca de significa perto de.','skill_code','directions_vocabulary','difficulty_level',2)),
 (jsonb_build_object('type','SPEAKING','instruction','Pratique a frase em voz alta ou por escrito.','prompt','¿Puedes repetirlo más despacio, por favor?','audio_text','¿Puedes repetirlo más despacio, por favor?','accepted_answers',jsonb_build_array('¿Puedes repetirlo más despacio, por favor?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('¿Puedes repetirlo más despacio, por favor?')),'explanation','É uma forma natural e educada de pedir repetição.','skill_code','directions_speaking','difficulty_level',3)))),
('TEC_KOREAN_FOUNDATIONS_V1','ko-v1-unit-3','ko-v1-u3-l2','카페에서 주문해요','단어: 물 (água), 차 (chá), 주세요 (por favor, dê-me), 하나 (um/uma), 얼마예요 (quanto custa?). Dialogue: “물 한 잔 주세요.” “네, 여기 있습니다.” Minji pede um copo de água, agradece e pergunta o preço. Pratique os blocos como expressões prontas; 한 잔 é um contador usado para bebidas em copos.',
jsonb_build_array(
 (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha o significado da expressão.','prompt','물 한 잔 주세요.','options',jsonb_build_array('Um copo de água, por favor.','Uma xícara de chá, por favor.','Dois livros, por favor.'),'accepted_answers',jsonb_build_array('Um copo de água, por favor.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Um copo de água, por favor.')),'explanation','물 é água; 한 잔 indica um copo; 주세요 faz o pedido educadamente.','skill_code','cafe_reading','difficulty_level',1)),
 (jsonb_build_object('type','LISTENING','instruction','Ouça o pedido e escolha a bebida.','prompt','O que Minji pediu?','options',jsonb_build_array('Água','Chá','Leite'),'audio_text','물 한 잔 주세요.','accepted_answers',jsonb_build_array('Água'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Água')),'explanation','물 significa água.','skill_code','cafe_listening','difficulty_level',1,'dialogue_speaker','Minji','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Minji','text','물 한 잔 주세요.'),jsonb_build_object('speaker','Clerk','text','네, 여기 있습니다.')))),
 (jsonb_build_object('type','MATCHING','instruction','Associe os blocos às traduções.','prompt','카페 표현','left_items',jsonb_build_array('물','차','주세요','얼마예요?'),'right_items',jsonb_build_array('Quanto custa?','chá','água','por favor, dê-me'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('물','água','차','chá','주세요','por favor, dê-me','얼마예요?','Quanto custa?')),'explanation','Use os blocos como expressões completas em uma situação de compra.','skill_code','cafe_vocabulary','difficulty_level',1)),
 (jsonb_build_object('type','WORD_ORDER','instruction','Organize as palavras coreanas.','prompt','“Um chá, por favor.”','word_bank',jsonb_build_array('주세요.','차','한','잔'),'accepted_answers',jsonb_build_array('차 한 잔 주세요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('차 한 잔 주세요.')),'explanation','A bebida vem antes do contador e do pedido 주세요.','skill_code','cafe_sentence_order','difficulty_level',2)),
 (jsonb_build_object('type','TRANSLATION','instruction','Escreva o pedido em coreano.','prompt','Quanto custa?','accepted_answers',jsonb_build_array('얼마예요?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('얼마예요?')),'explanation','얼마예요? pergunta o preço de algo.','skill_code','cafe_writing','difficulty_level',2)),
 (jsonb_build_object('type','FILL_BLANK','instruction','Complete com o pedido educado.','prompt','물 한 잔 ___.','options',jsonb_build_array('주세요','얼마예요','학교'),'accepted_answers',jsonb_build_array('주세요'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('주세요')),'explanation','주세요 transforma a expressão em um pedido educado.','skill_code','cafe_vocabulary','difficulty_level',1)),
 (jsonb_build_object('type','SPEAKING','instruction','Repita ou digite a expressão.','prompt','차 한 잔 주세요.','audio_text','차 한 잔 주세요.','accepted_answers',jsonb_build_array('차 한 잔 주세요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('차 한 잔 주세요.')),'explanation','A expressão significa “Um chá, por favor”.','skill_code','cafe_speaking','difficulty_level',2)))),
('TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER','en-v4-unit-5','en-v4-u5-l2','Meet a new classmate','Words: classmate (colega de turma), subject (matéria), favorite (favorito), together (juntos), because (porque). Dialogue: “What is your favorite subject?” “Science, because we do experiments.” Ava introduces herself, asks Sam the same question, and invites him to work together on the class project.',
jsonb_build_array(
 (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Choose the subject Sam likes.','prompt','What is Sam’s favorite subject?','options',jsonb_build_array('Science','History','Music'),'accepted_answers',jsonb_build_array('Science'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Science')),'explanation','Sam answers “Science”.','skill_code','classroom_reading','difficulty_level',1)),
 (jsonb_build_object('type','LISTENING','instruction','Listen and choose why Sam likes the subject.','prompt','Why does Sam like science?','options',jsonb_build_array('They do experiments.','They read maps.','They play a match.'),'audio_text','Science is my favorite because we do experiments.','accepted_answers',jsonb_build_array('They do experiments.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('They do experiments.')),'explanation','Because introduces the reason.','skill_code','classroom_listening','difficulty_level',2,'dialogue_speaker','Sam','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Ava','text','What is your favorite subject?'),jsonb_build_object('speaker','Sam','text','Science, because we do experiments.')))),
 (jsonb_build_object('type','MATCHING','instruction','Match each word with its meaning.','prompt','Meeting classmates','left_items',jsonb_build_array('classmate','subject','favorite','together'),'right_items',jsonb_build_array('juntos','matéria','colega de turma','favorito'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('classmate','colega de turma','subject','matéria','favorite','favorito','together','juntos')),'explanation','Use the words to talk about school and preferences.','skill_code','classroom_vocabulary','difficulty_level',1)),
 (jsonb_build_object('type','WORD_ORDER','instruction','Put the words in order.','prompt','“Qual é sua matéria favorita?”','word_bank',jsonb_build_array('subject?','your','favorite','is','What'),'accepted_answers',jsonb_build_array('What is your favorite subject?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('What is your favorite subject?')),'explanation','The question word What comes first.','skill_code','classroom_sentence_order','difficulty_level',2)),
 (jsonb_build_object('type','TRANSLATION','instruction','Write in English.','prompt','Vamos trabalhar juntos.','accepted_answers',jsonb_build_array('Let us work together.','Let’s work together.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Let us work together.','Let’s work together.')),'explanation','Together means doing something with another person.','skill_code','classroom_writing','difficulty_level',2)))),
('TEC_SPANISH_FOUNDATIONS_V2_BEGINNER','es-v2b-unit-5','es-v2b-u5-l2','Conocemos a un compañero','Palabras: compañero (colega), asignatura (matéria), favorita (favorita), juntos (juntos), porque (porque). Diálogo: “¿Cuál es tu asignatura favorita?” “La ciencia, porque hacemos experimentos.” Ana e Pablo se apresentam, conversam sobre a escola e combinam fazer juntos o próximo trabalho.',
jsonb_build_array(
 (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha a matéria favorita de Pablo.','prompt','¿Cuál es la asignatura favorita de Pablo?','options',jsonb_build_array('La ciencia','La historia','La música'),'accepted_answers',jsonb_build_array('La ciencia'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('La ciencia')),'explanation','Pablo responde La ciencia.','skill_code','classroom_reading','difficulty_level',1)),
 (jsonb_build_object('type','LISTENING','instruction','Ouça e escolha o motivo.','prompt','¿Por qué le gusta la ciencia?','options',jsonb_build_array('Hacen experimentos.','Leen mapas.','Juegan un partido.'),'audio_text','Me gusta la ciencia porque hacemos experimentos.','accepted_answers',jsonb_build_array('Hacen experimentos.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Hacen experimentos.')),'explanation','Porque introduz a razão.','skill_code','classroom_listening','difficulty_level',2,'dialogue_speaker','Pablo','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Ana','text','¿Cuál es tu asignatura favorita?'),jsonb_build_object('speaker','Pablo','text','La ciencia, porque hacemos experimentos.')))),
 (jsonb_build_object('type','MATCHING','instruction','Associe as palavras ao significado.','prompt','En clase','left_items',jsonb_build_array('compañero','asignatura','favorita','juntos'),'right_items',jsonb_build_array('matéria','juntos','colega','favorita'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('compañero','colega','asignatura','matéria','favorita','favorita','juntos','juntos')),'explanation','Use essas palavras para conversar sobre a escola.','skill_code','classroom_vocabulary','difficulty_level',1)),
 (jsonb_build_object('type','WORD_ORDER','instruction','Organize as palavras.','prompt','“Qual é sua matéria favorita?”','word_bank',jsonb_build_array('favorita?','asignatura','tu','es','¿Cuál'),'accepted_answers',jsonb_build_array('¿Cuál es tu asignatura favorita?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('¿Cuál es tu asignatura favorita?')),'explanation','A pergunta começa com ¿Cuál es...?','skill_code','classroom_sentence_order','difficulty_level',2)),
 (jsonb_build_object('type','TRANSLATION','instruction','Escreva em espanhol.','prompt','Vamos trabalhar juntos.','accepted_answers',jsonb_build_array('Vamos a trabajar juntos.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Vamos a trabajar juntos.')),'explanation','Juntos concorda com um grupo masculino ou misto.','skill_code','classroom_writing','difficulty_level',2)))),
('TEC_KOREAN_FOUNDATIONS_V2_BEGINNER','ko-v2b-unit-5','ko-v2b-u5-l2','수업 시간','단어: 수업 (aula), 오늘 (hoje), 몇 시 (que horas), 시작해요 (começa), 같이 (juntos). Dialogue: “수업이 몇 시에 시작해요?” “아홉 시에 시작해요.” Yuna pergunta o horário, encontra o colega antes da aula e diz que vão estudar juntos depois. Em respostas simples, o horário costuma vir antes do verbo.',
jsonb_build_array(
 (jsonb_build_object('type','MULTIPLE_CHOICE','instruction','Escolha o horário informado.','prompt','수업이 몇 시에 시작해요?','options',jsonb_build_array('Às nove.','Às sete.','Às onze.'),'accepted_answers',jsonb_build_array('Às nove.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('Às nove.')),'explanation','A resposta 아홉 시에 significa às nove horas.','skill_code','schedule_reading','difficulty_level',1)),
 (jsonb_build_object('type','LISTENING','instruction','Ouça e escolha o que acontece às nove.','prompt','O que começa às nove?','options',jsonb_build_array('A aula','O almoço','O ônibus'),'audio_text','수업은 아홉 시에 시작해요.','accepted_answers',jsonb_build_array('A aula'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('A aula')),'explanation','수업 significa aula; 시작해요 significa começa.','skill_code','schedule_listening','difficulty_level',2,'dialogue_speaker','Yuna','dialogue_context',jsonb_build_array(jsonb_build_object('speaker','Yuna','text','수업이 몇 시에 시작해요?'),jsonb_build_object('speaker','Friend','text','아홉 시에 시작해요.')))),
 (jsonb_build_object('type','MATCHING','instruction','Associe as expressões ao significado.','prompt','시간 표현','left_items',jsonb_build_array('수업','오늘','몇 시','같이'),'right_items',jsonb_build_array('hoje','juntos','aula','que horas'),'answer_key',jsonb_build_object('pairs',jsonb_build_object('수업','aula','오늘','hoje','몇 시','que horas','같이','juntos')),'explanation','As palavras ajudam a perguntar e combinar um horário.','skill_code','schedule_vocabulary','difficulty_level',1)),
 (jsonb_build_object('type','WORD_ORDER','instruction','Organize os blocos coreanos.','prompt','“A aula começa às nove.”','word_bank',jsonb_build_array('시작해요.','아홉','수업은','시에'),'accepted_answers',jsonb_build_array('수업은 아홉 시에 시작해요.'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('수업은 아홉 시에 시작해요.')),'explanation','O horário aparece antes do verbo 시작해요.','skill_code','schedule_sentence_order','difficulty_level',2)),
 (jsonb_build_object('type','TRANSLATION','instruction','Escreva a pergunta em coreano.','prompt','Que horas começa a aula?','accepted_answers',jsonb_build_array('수업이 몇 시에 시작해요?'),'answer_key',jsonb_build_object('accepted',jsonb_build_array('수업이 몇 시에 시작해요?')),'explanation','몇 시에 pergunta em que horário algo acontece.','skill_code','schedule_writing','difficulty_level',2))));

insert into public.tec_english_lessons
  (id, unit_id, position, title, introduction, xp_reward, content_version, author, publication_status, review_status)
select lesson_id, unit_id, 2, title, introduction, 30, 1,
       'Equipe de conteúdo Tec Escola', 'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'
  from _tec_idiomas_followup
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
  from _tec_idiomas_followup expansion
 cross join lateral jsonb_array_elements(expansion.exercises) with ordinality as item(value, position)
 cross join lateral jsonb_to_record(item.value) as exercise(
   type text, instruction text, prompt text, options jsonb, word_bank jsonb,
   left_items jsonb, right_items jsonb, audio_text text, accepted_answers jsonb,
   answer_key jsonb, explanation text, skill_code text, difficulty_level integer,
   dialogue_speaker text, dialogue_context jsonb
 )
on conflict (id) do nothing;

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
      and (select count(*) from public.tec_english_units unit where unit.course_code = course.course_code) =
          case when course.course_code in ('TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION','TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER','TEC_SPANISH_FOUNDATIONS_V2_BEGINNER','TEC_KOREAN_FOUNDATIONS_V2_BEGINNER') then 5 else 3 end
      and (select count(*) from public.tec_english_lessons lesson join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code) =
          case when course.course_code in ('TEC_SPANISH_FOUNDATIONS_V1','TEC_KOREAN_FOUNDATIONS_V1') then 10 else 18 end
      and (select count(*) from public.tec_english_exercises exercise join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id join public.tec_english_units unit on unit.id = lesson.unit_id where unit.course_code = course.course_code) =
          case course.course_code
            when 'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION' then 126
            when 'TEC_SPANISH_FOUNDATIONS_V1' then 70
            when 'TEC_KOREAN_FOUNDATIONS_V1' then 70
            when 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER' then 86
            when 'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER' then 86
            when 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER' then 82
            else -1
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
               else count(exercise.id) not between 4 and 5 end)
      and (course.course_code not in ('TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER','TEC_SPANISH_FOUNDATIONS_V2_BEGINNER','TEC_KOREAN_FOUNDATIONS_V2_BEGINNER')
        or private.tec_idiomas_v4_manifest_matches(course.course_code, course.content_version)));
$$;
revoke all on function private.tec_idiomas_v3_course_content_eligible(text, integer) from public, anon, authenticated;

do $$
begin
  if exists (
    select 1 from _tec_idiomas_followup expansion
    where not exists (select 1 from public.tec_english_lessons lesson where lesson.id = expansion.lesson_id and lesson.unit_id = expansion.unit_id and lesson.position = 2 and lesson.publication_status = 'STAGING' and lesson.review_status = 'PEDAGOGICAL_REVIEW_PENDING')
       or (select count(*) from public.tec_english_exercises exercise where exercise.lesson_id = expansion.lesson_id and exercise.publication_status = 'STAGING' and exercise.review_status = 'PEDAGOGICAL_REVIEW_PENDING') <> jsonb_array_length(expansion.exercises)
  ) then raise exception 'TEC_IDIOMAS_CURRICULUM_FOLLOWUP_INTEGRITY_FAILED'; end if;
end $$;
