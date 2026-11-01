# Modelo matemático del planificador de horarios

Este documento describe el **MVP local** con la cuadrícula histórica `Horarios-2024-2.pdf`. GitHub y muchos visores de Markdown muestran las expresiones entre `$$` como LaTeX. El PDF es de la Facultad de Ingeniería Mexicali, periodo **2024-2**; no representa oferta ni cupos actuales.

## 1. Datos y unidades

Sea $M$ el conjunto de materias que eligió el estudiante. Para cada materia $m$, $B_m$ es el conjunto de **opciones completas** que pudimos construir a partir del PDF. Una opción combina los componentes `C`, `T`, `L` o `P` que aparecen en el mismo grupo de página. Cada opción $b$ tiene sesiones $S_b$; cada sesión indica día, hora de inicio y hora de fin.

La cuadrícula no explica formalmente qué significan `C`, `T`, `L` y `P`, ni cómo enlazar componentes entre grupos distintos. Por ello, el MVP combina componentes **solo dentro del mismo grupo de página** y muestra las claves de control que lo componen. Antes de utilizarlo para inscripciones reales se deben confirmar estas reglas con datos oficiales. `CAP` se muestra como capacidad publicada en 2024, jamás como disponibilidad actual. `ASG` aparece como `**` y no permite calcular vacantes.

Representamos las horas como minutos desde medianoche. Por ejemplo, 08:30 equivale a $510$ minutos. Dos sesiones del mismo día se traslapan cuando:

$$
\operatorname{choque}(s,t) \iff
s_{\text{inicio}} < t_{\text{fin}}
\;\land\;
t_{\text{inicio}} < s_{\text{fin}}.
$$

Usamos intervalos semiabiertos $[\text{inicio},\text{fin})$: una clase que acaba a las 10:00 puede ir seguida por otra que empieza a las 10:00.

## 2. Variables y restricciones duras

La variable binaria $x_{mb}$ vale $1$ si escogemos la opción $b$ de la materia $m$:

$$
x_{mb}\in\{0,1\},\qquad
\sum_{b\in B_m}x_{mb}=1\quad\forall m\in M.
$$

El estudiante cursa exactamente una opción por cada materia elegida. En el MVP las materias seleccionadas son obligatorias para el cálculo. Si dos opciones chocan, no pueden entrar en el mismo plan:

$$
x_{mb}+x_{nc}\le 1
\quad\text{si alguna sesión de }b\text{ choca con alguna de }c.
$$

Sea $[a_d,z_d]$ el horario permitido del estudiante en el día $d$. Para admitir una opción, todas sus sesiones deben cumplir:

$$
a_d \le s_{\text{inicio}} < s_{\text{fin}} \le z_d.
$$

Si el alumno pide un bloque libre obligatorio $[u_d,v_d)$, ninguna sesión elegida puede traslaparlo. Si marca que **perdió** una clave de control $k$, eliminamos de $B_m$ toda opción que contenga $k$. Si una opción ya quedó **confirmada**, la fijamos:

$$
x_{m,b_{\text{confirmada}}}=1.
$$

## 3. Preferencias blandas y puntuación

Para cada día ocupado $d$, definimos el tiempo en campus y los huecos:

$$
H_d=\max_{s\in S_d}(s_{\text{fin}})-\min_{s\in S_d}(s_{\text{inicio}}),
\qquad
G_d=H_d-\left|\bigcup_{s\in S_d}s\right|.
$$

El MVP ordena horarios factibles por una función simple y visible. Un ejemplo de pesos iniciales es:

$$
\operatorname{costo}(X)=
2\sum_d G_d
+0.25\sum_d H_d
+30\,D_{\text{ocupados}}.
$$

Se **minimiza** el costo. Los huecos pesan más que el tiempo total en campus, y un día ocupado adicional agrega 30 unidades. Estos pesos son una decisión de producto que después puede ajustarse con preferencias del estudiante; no son reglas de UABC.

### Preferencias de docentes

Cada opción completa hereda los docentes de sus componentes. En la interfaz todos los docentes están permitidos al inicio. Si se veta uno, se eliminan todas las opciones que lo incluyen, incluso en la búsqueda relajada; la palomita lo vuelve a permitir. La API conserva soporte para docentes preferidos: si se envían, cada opción sin ninguno de ellos suma 45 unidades al costo, aunque esa preferencia no se ofrece en el selector actual. El objetivo de CP-SAT usa cuatro veces esa penalización, igual que el resto de coeficientes enteros. Los grupos ofertados se cuentan por carrera, plan y grupo de página para no duplicar laboratorios u otros componentes del mismo grupo. Las fotos son ejemplos de HeroUI; los correos `@uabc.edu.mx` y las estrellas todavía no contienen datos verificados.

## 4. Reoptimización tras «Me ganaron esta»

Supongamos que el plan actual usa la opción $b^*$ para una materia y se perdió la clave de control $k$ que contiene. Agregamos $k$ al conjunto de controles excluidos $L$:

$$
B'_m=\{b\in B_m: \operatorname{controles}(b)\cap L=\varnothing\}.
$$

En **conservar lo posible**, fijamos las opciones confirmadas y favorecemos conservar las otras selecciones previas mediante una penalización por cambio:

$$
\operatorname{costo}_{\text{conservar}}(X)=
\operatorname{costo}(X)
+\lambda\sum_{m\in M_{\text{no confirmadas}}}
\mathbf{1}[b_m\ne b_m^{\text{anterior}}].
$$

En **desde cero**, usamos $\lambda=0$ para las materias no confirmadas. En ambos modos, el grupo perdido queda fuera y los confirmados se mantienen fijos. Primero se intentan alternativas de la misma materia; si causan choques, se recombinan las demás materias.

## 5. Cómo lo resuelve el MVP

Para un máximo inicial de **cinco materias**, la ruta `/api/solve` ejecuta [Google OR-Tools CP-SAT](https://developers.google.com/optimization/cp/) en Python. Cada opción tiene una variable booleana. El modelo exige exactamente una opción por materia y prohíbe pares que se traslapen. También calcula el primer y último horario de cada día para penalizar huecos, tiempo en campus y días ocupados. El objetivo se multiplica por cuatro para trabajar con coeficientes enteros.

Después de cada solución, se agrega una restricción que excluye esa combinación exacta y se vuelve a resolver, hasta obtener tres alternativas distintas. Cada búsqueda tiene un límite de tres segundos; si se agota el tiempo, se señala que la alternativa puede no ser óptima. Al pulsar «Me ganaron», se excluye ese control y se construye otro modelo. Los puntos de subasta **no se optimizan todavía**: el PDF no contiene reglas de puja ni historial de adjudicaciones para inferir probabilidades confiables.

Cuando ningún horario cumple los filtros, hacemos una segunda búsqueda que mantiene como restricciones duras **una opción por materia, cero choques, grupos perdidos fuera y grupos confirmados fijos**. Solo relajamos la hora de entrada/salida, el día libre y el bloque libre. Para cada sesión contamos los minutos de clase que caen fuera del rango permitido, en el día libre o dentro del bloque libre. Minimizamos primero la suma de esos minutos; después usamos desempates para preferir menos filtros incumplidos y menos días ocupados. Mostramos el horario resultante en el calendario y señalamos tanto los minutos de clase fuera de los filtros como el máximo adelanto de entrada y retraso de salida. Si tampoco existe un horario sin choques bajo esas condiciones, se mantiene el diagnóstico de materias incompatibles.

## 6. Casos que debemos probar

1. Dos clases que se tocan a las 10:00 son compatibles; si comparten un minuto, chocan.
2. Una opción con laboratorio incluye todas sus sesiones y no se reduce a la parte teórica.
3. Perder una clave de control la excluye de todas las opciones futuras.
4. Una materia confirmada no cambia durante «conservar» ni «desde cero».
5. Si no existe horario completo, se informa qué materias no tienen una combinación compatible; no se muestra un plan inválido.
