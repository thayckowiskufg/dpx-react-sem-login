import { useEffect, useMemo, useRef, useState } from 'react'
import { Country, State, City } from 'country-state-city'
import { buscarEstados, buscarMunicipios, ehBrasil } from '../api/ibge'
import { uploadFiles } from '../api/uploadFile'

// Até 2 dígitos inteiros e 1 casa decimal (ex.: "12" ou "12,5") — suficiente
// para idade de animal em anos, e evita entradas absurdas tipo "12.34.56".
const NUMBER_PATTERN = /^[0-9]{0,2}([.,][0-9]{0,1})?$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ALL_COUNTRIES = Country.getAllCountries().sort((a, b) => a.name.localeCompare(b.name))

function LocationSelect({ placeholder, options, value, onChange, disabled }) {
  return (
    <select
      className="select-input"
      value={value ?? ''}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value || undefined)}
    >
      <option value="">{disabled ? placeholder.disabled : placeholder.enabled}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  )
}

const WHEEL_ITEM_HEIGHT = 36
const WHEEL_VISIBLE_ROWS = 7
const WHEEL_VISIBLE_HEIGHT = WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ROWS
const WHEEL_PADDING = (WHEEL_VISIBLE_HEIGHT - WHEEL_ITEM_HEIGHT) / 2

function WheelColumn({ values, selected, onSelect }) {
  const scrollRef = useRef(null)
  const timeoutRef = useRef(null)
  const rafRef = useRef(null)
  const isFirstRender = useRef(true)
  const [liveIndex, setLiveIndex] = useState(() => Math.max(0, values.indexOf(selected)))

  useEffect(() => {
    if (!isFirstRender.current) return
    isFirstRender.current = false
    const el = scrollRef.current
    if (!el) return
    const index = Math.max(0, values.indexOf(selected))
    el.scrollTop = index * WHEEL_ITEM_HEIGHT
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleScroll(event) {
    const scrollTop = event.target.scrollTop

    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => setLiveIndex(scrollTop / WHEEL_ITEM_HEIGHT))

    clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => {
      const index = Math.max(0, Math.min(Math.round(scrollTop / WHEEL_ITEM_HEIGHT), values.length - 1))
      onSelect(values[index])
      const el = scrollRef.current
      if (el) el.scrollTop = index * WHEEL_ITEM_HEIGHT
      setLiveIndex(index)
    }, 130)
  }

  return (
    <div
      ref={scrollRef}
      className="wheel-scroll"
      onScroll={handleScroll}
      style={{ paddingTop: WHEEL_PADDING, paddingBottom: WHEEL_PADDING, height: WHEEL_VISIBLE_HEIGHT }}
    >
      {values.map((v, index) => {
        const distance = Math.abs(index - liveIndex)
        const opacity = Math.max(0.18, 1 - distance * 0.3)
        const scale = Math.max(0.7, 1 - distance * 0.13)
        return (
          <div
            key={v}
            className="wheel-item"
            style={{ height: WHEEL_ITEM_HEIGHT, opacity, transform: `scale(${scale})` }}
          >
            {v}
          </div>
        )
      })}
    </div>
  )
}

const YEAR_OPTIONS_CACHE = {}
function getYearOptions(maxYears) {
  if (!YEAR_OPTIONS_CACHE[maxYears]) {
    YEAR_OPTIONS_CACHE[maxYears] = Array.from({ length: maxYears + 1 }, (_, i) => i)
  }
  return YEAR_OPTIONS_CACHE[maxYears]
}
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i)

function formatAgeSummary(anos, meses) {
  const parts = []
  if (anos > 0) parts.push(`${anos} ano${anos === 1 ? '' : 's'}`)
  if (meses > 0 || anos === 0) parts.push(`${meses} ${meses === 1 ? 'mês' : 'meses'}`)
  return parts.join(' e ')
}

function AgeField({ field, value, onChange }) {
  const [expanded, setExpanded] = useState(false)
  const anos = value?.anos ?? 0
  const meses = value?.meses ?? 0
  const years = useMemo(() => getYearOptions(field.maxYears ?? 30), [field.maxYears])

  if (!expanded) {
    return (
      <button type="button" className="age-summary" onClick={() => setExpanded(true)}>
        <span>{formatAgeSummary(anos, meses)}</span>
        <span className="age-summary-edit">Alterar</span>
      </button>
    )
  }

  return (
    <div className="age-field">
      <div className="age-wheel-group">
        <div className="wheel-highlight-pill" style={{ height: WHEEL_ITEM_HEIGHT }} />
        <div className="wheel-column">
          <WheelColumn values={years} selected={anos} onSelect={(next) => onChange({ anos: next, meses })} />
        </div>
        <span className="age-wheel-label" style={{ height: WHEEL_ITEM_HEIGHT, lineHeight: `${WHEEL_ITEM_HEIGHT}px` }}>
          anos
        </span>
        <div className="wheel-column">
          <WheelColumn values={MONTH_OPTIONS} selected={meses} onSelect={(next) => onChange({ anos, meses: next })} />
        </div>
        <span className="age-wheel-label" style={{ height: WHEEL_ITEM_HEIGHT, lineHeight: `${WHEEL_ITEM_HEIGHT}px` }}>
          meses
        </span>
      </div>
      <button type="button" className="age-done-button" onClick={() => setExpanded(false)}>
        Concluído
      </button>
    </div>
  )
}

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => i)
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => i)
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => i)

function formatDurationSummary(dias, horas, minutos) {
  const parts = []
  if (dias > 0) parts.push(`${dias} dia${dias === 1 ? '' : 's'}`)
  if (horas > 0) parts.push(`${horas}h`)
  if (minutos > 0 || (dias === 0 && horas === 0)) parts.push(`${minutos}min`)
  return parts.join(' ')
}

function DurationField({ value, onChange }) {
  const [expanded, setExpanded] = useState(false)
  const dias = value?.dias ?? 0
  const horas = value?.horas ?? 0
  const minutos = value?.minutos ?? 0

  if (!expanded) {
    return (
      <button type="button" className="age-summary" onClick={() => setExpanded(true)}>
        <span>{formatDurationSummary(dias, horas, minutos)}</span>
        <span className="age-summary-edit">Alterar</span>
      </button>
    )
  }

  return (
    <div className="age-field">
      <div className="age-wheel-group">
        <div className="wheel-highlight-pill" style={{ height: WHEEL_ITEM_HEIGHT }} />
        <div className="wheel-column">
          <WheelColumn values={DAY_OPTIONS} selected={dias} onSelect={(next) => onChange({ dias: next, horas, minutos })} />
        </div>
        <span className="age-wheel-label" style={{ height: WHEEL_ITEM_HEIGHT, lineHeight: `${WHEEL_ITEM_HEIGHT}px` }}>
          dias
        </span>
        <div className="wheel-column">
          <WheelColumn values={HOUR_OPTIONS} selected={horas} onSelect={(next) => onChange({ dias, horas: next, minutos })} />
        </div>
        <span className="age-wheel-label" style={{ height: WHEEL_ITEM_HEIGHT, lineHeight: `${WHEEL_ITEM_HEIGHT}px` }}>
          horas
        </span>
        <div className="wheel-column">
          <WheelColumn values={MINUTE_OPTIONS} selected={minutos} onSelect={(next) => onChange({ dias, horas, minutos: next })} />
        </div>
        <span className="age-wheel-label" style={{ height: WHEEL_ITEM_HEIGHT, lineHeight: `${WHEEL_ITEM_HEIGHT}px` }}>
          min
        </span>
      </div>
      <button type="button" className="age-done-button" onClick={() => setExpanded(false)}>
        Concluído
      </button>
    </div>
  )
}

const COUNT_OPTIONS_CACHE = {}
function getCountOptions(max) {
  if (!COUNT_OPTIONS_CACHE[max]) {
    COUNT_OPTIONS_CACHE[max] = Array.from({ length: max + 1 }, (_, i) => i)
  }
  return COUNT_OPTIONS_CACHE[max]
}

function CountField({ field, value, onChange }) {
  const [expanded, setExpanded] = useState(false)
  const count = value ?? 0
  const options = useMemo(() => getCountOptions(field.max ?? 100), [field.max])

  if (!expanded) {
    return (
      <button type="button" className="age-summary" onClick={() => setExpanded(true)}>
        <span>{count}</span>
        <span className="age-summary-edit">Alterar</span>
      </button>
    )
  }

  return (
    <div className="age-field">
      <div className="age-wheel-group">
        <div className="wheel-highlight-pill" style={{ height: WHEEL_ITEM_HEIGHT }} />
        <div className="wheel-column">
          <WheelColumn values={options} selected={count} onSelect={onChange} />
        </div>
      </div>
      <button type="button" className="age-done-button" onClick={() => setExpanded(false)}>
        Concluído
      </button>
    </div>
  )
}

function CountryField({ value, onChange }) {
  const options = useMemo(() => ALL_COUNTRIES.map((country) => country.name), [])
  return (
    <LocationSelect
      placeholder={{ enabled: 'Selecione o país', disabled: 'Selecione o país' }}
      options={options}
      value={value}
      onChange={onChange}
    />
  )
}

// Estados do IBGE quando o país é o Brasil; null enquanto carrega ou se a
// API não responder, e aí quem chama usa a base offline.
function useEstadosDoIbge(countryName) {
  const [estados, setEstados] = useState(null)

  useEffect(() => {
    if (!ehBrasil(countryName)) {
      setEstados(null)
      return
    }
    let ativo = true
    buscarEstados().then((lista) => {
      if (ativo) setEstados(lista)
    })
    return () => {
      ativo = false
    }
  }, [countryName])

  return estados
}

function StateField({ value, onChange, countryName }) {
  const country = useMemo(() => ALL_COUNTRIES.find((item) => item.name === countryName), [countryName])
  const estadosIbge = useEstadosDoIbge(countryName)
  const options = useMemo(() => {
    if (estadosIbge) return estadosIbge.map((estado) => estado.nome)
    if (!country) return []
    return State.getStatesOfCountry(country.isoCode)
      .map((state) => state.name)
      .sort((a, b) => a.localeCompare(b))
  }, [country, estadosIbge])

  // Alguns países não têm estados/províncias cadastrados na base: nesse caso,
  // libera um campo de texto livre para não travar quem preenche o formulário.
  if (country && options.length === 0) {
    return (
      <input
        className="text-input"
        type="text"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  return (
    <LocationSelect
      placeholder={{ enabled: 'Selecione o estado', disabled: 'Selecione o país primeiro' }}
      options={options}
      value={value}
      onChange={onChange}
      disabled={!country}
    />
  )
}

function CityField({ value, onChange, countryName, stateName }) {
  const country = useMemo(() => ALL_COUNTRIES.find((item) => item.name === countryName), [countryName])
  const estadosIbge = useEstadosDoIbge(countryName)
  const [municipios, setMunicipios] = useState(null)

  // Sigla do estado escolhido, para pedir os municípios ao IBGE.
  const siglaIbge = useMemo(() => {
    if (!estadosIbge || !stateName) return null
    return estadosIbge.find((estado) => estado.nome === stateName)?.sigla ?? null
  }, [estadosIbge, stateName])

  useEffect(() => {
    if (!siglaIbge) {
      setMunicipios(null)
      return
    }
    let ativo = true
    buscarMunicipios(siglaIbge).then((lista) => {
      if (ativo) setMunicipios(lista)
    })
    return () => {
      ativo = false
    }
  }, [siglaIbge])

  const state = useMemo(() => {
    if (!country) return null
    return State.getStatesOfCountry(country.isoCode).find((item) => item.name === stateName) ?? null
  }, [country, stateName])

  const options = useMemo(() => {
    if (municipios) return municipios
    if (!country || !state) return []
    return City.getCitiesOfState(country.isoCode, state.isoCode)
      .map((city) => city.name)
      .sort((a, b) => a.localeCompare(b))
  }, [country, state, municipios])

  // Sem estado selecionado, ou sem cidades cadastradas para ele, cai para
  // texto livre. Com os municípios do IBGE já carregados, segue pelo select
  // mesmo que a base offline não reconheça o nome do estado.
  if ((!state && !municipios) || options.length === 0) {
    return (
      <input
        className="text-input"
        type="text"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={!countryName}
        placeholder={!countryName ? 'Selecione o país e o estado primeiro' : undefined}
      />
    )
  }

  return (
    <LocationSelect
      placeholder={{ enabled: 'Selecione a cidade', disabled: 'Selecione o estado primeiro' }}
      options={options}
      value={value}
      onChange={onChange}
      disabled={!state && !municipios}
    />
  )
}

// Confia na extensão do nome do arquivo além do tipo MIME reportado pelo
// navegador — alguns sistemas/navegadores relatam o MIME errado ou vazio
// para certos formatos de vídeo, o que deixaria passar um arquivo do tipo
// errado (ex.: vídeo no campo de exame) só checando o MIME.
function hasAcceptedExtension(fileName, acceptAttr) {
  if (!acceptAttr) return true
  const extensions = acceptAttr.split(',').map((ext) => ext.trim().toLowerCase())
  const lowerName = fileName.toLowerCase()
  return extensions.some((ext) => lowerName.endsWith(ext))
}

function FileInput({ field, value, onChange, submissionId }) {
  // Cada item de "files" é { name, url } depois de enviado para o Drive.
  const files = Array.isArray(value) ? value : []
  const [localError, setLocalError] = useState('')
  const [uploading, setUploading] = useState(false)

  function handleFiles(event) {
    const picked = Array.from(event.target.files || [])
    event.target.value = ''
    if (picked.length === 0) return

    const accepted = []
    let rejected = false

    picked.forEach((file) => {
      const typeOk = !field.accept || field.accept.includes(file.type)
      const extensionOk = hasAcceptedExtension(file.name, field.acceptAttr)
      const sizeOk = !field.maxSizeMB || file.size <= field.maxSizeMB * 1024 * 1024
      if (!typeOk || !extensionOk || !sizeOk) {
        rejected = true
        return
      }
      accepted.push(file)
    })

    if (rejected) {
      const sizePart = field.maxSizeMB ? ` e até ${field.maxSizeMB}MB` : ''
      setLocalError(`Formato inválido. Envie apenas arquivos ${field.acceptLabel}${sizePart}.`)
    } else {
      setLocalError('')
    }

    if (accepted.length === 0) return

    setUploading(true)
    uploadFiles(accepted, { submissionId, driveFolder: field.driveFolder })
      .then((uploaded) => {
        setLocalError('')
        onChange(field.multiple ? [...files, ...uploaded] : uploaded.slice(0, 1))
      })
      .catch((error) => {
        setLocalError(error.message || 'Falha ao enviar o arquivo. Tente novamente.')
      })
      .finally(() => setUploading(false))
  }

  function removeFile(index) {
    onChange(files.filter((_, i) => i !== index))
  }

  return (
    <div className="file-field">
      <input
        className="file-input"
        type="file"
        accept={field.acceptAttr}
        multiple={!!field.multiple}
        disabled={uploading || !submissionId}
        onChange={handleFiles}
      />
      {field.acceptLabel && (
        <p className="file-hint">
          Formatos aceitos: {field.acceptLabel}
          {field.maxSizeMB ? ` · até ${field.maxSizeMB}MB por arquivo` : ''}
        </p>
      )}
      {!submissionId && <p className="file-hint">Carregando...</p>}
      {uploading && <p className="file-hint">Enviando para o Google Drive…</p>}
      {localError && <p className="field-error">{localError}</p>}
      {files.length > 0 && (
        <ul className="file-list">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`}>
              <a href={file.url} target="_blank" rel="noreferrer">
                {file.name}
              </a>
              <button type="button" className="file-remove" onClick={() => removeFile(index)}>
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Field({ field, value, answers, onChange, error, submissionId }) {
  const { label, type } = field

  function renderInput() {
    switch (type) {
      case 'text':
        return (
          <input
            className="text-input"
            type="text"
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value)}
          />
        )

      case 'email': {
        const isValid = !!value && EMAIL_PATTERN.test(value)
        return (
          <div className="email-field">
            <input
              className={`text-input${isValid ? ' valid' : ''}`}
              type="email"
              inputMode="email"
              placeholder="nome@exemplo.com"
              value={value ?? ''}
              onChange={(event) => onChange(event.target.value)}
            />
            {isValid && <span className="email-valid-icon">✓</span>}
          </div>
        )
      }

      case 'age':
        return <AgeField field={field} value={value} onChange={onChange} />

      case 'count':
        return <CountField field={field} value={value} onChange={onChange} />

      case 'duration':
        return <DurationField value={value} onChange={onChange} />

      case 'select':
        return (
          <LocationSelect
            placeholder={{ enabled: 'Selecione uma opção', disabled: 'Selecione uma opção' }}
            options={field.options}
            value={value}
            onChange={onChange}
          />
        )

      case 'country':
        return <CountryField value={value} onChange={onChange} />

      case 'state':
        return <StateField value={value} onChange={onChange} countryName={answers?.[field.dependsOn]} />

      case 'city':
        return (
          <CityField
            value={value}
            onChange={onChange}
            countryName={answers?.pais}
            stateName={answers?.[field.dependsOn]}
          />
        )

      case 'number':
        return (
          <div className={`number-field${field.unit ? ' with-unit' : ''}`}>
            <input
              className="text-input"
              type="text"
              inputMode="decimal"
              maxLength={5}
              value={value ?? ''}
              onChange={(event) => {
                const next = event.target.value
                if (NUMBER_PATTERN.test(next)) onChange(next)
              }}
            />
            {field.unit && <span className="number-unit">{field.unit}</span>}
          </div>
        )

      case 'date':
        return (
          <input
            className="text-input"
            type="date"
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value)}
          />
        )

      case 'textarea':
        return (
          <textarea
            className="text-input textarea"
            rows={4}
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value)}
          />
        )

      case 'radio':
        return (
          <LocationSelect
            placeholder={{ enabled: 'Selecione uma opção', disabled: 'Selecione uma opção' }}
            options={field.options}
            value={value}
            onChange={onChange}
          />
        )

      case 'multiselect': {
        // Apesar do nome (mantido por compatibilidade com o schema e a
        // planilha), só é permitido selecionar uma alternativa por vez —
        // por isso também vira um dropdown, igual ao campo de cidade,
        // ocupando menos espaço vertical que uma grade de chips.
        const selected = Array.isArray(value) ? value : []
        return (
          <LocationSelect
            placeholder={{ enabled: 'Selecione uma opção', disabled: 'Selecione uma opção' }}
            options={field.options}
            value={selected[0]}
            onChange={(option) => onChange(option ? [option] : [])}
          />
        )
      }

      // Escolha múltipla de verdade: o enunciado pede todas as opções
      // aplicáveis, então o campo guarda uma lista. Usa botões alternáveis em
      // vez de dropdown porque quem responde precisa ver o que já marcou sem
      // abrir a lista de novo. Na planilha, os valores saem separados por
      // ponto e vírgula (ver api/submitAnswers.js).
      case 'checklist': {
        const marcadas = Array.isArray(value) ? value : []
        // Opções que anulam as demais: marcar "nenhuma" limpa o resto, e
        // marcar qualquer outra limpa essas.
        const exclusivas = field.exclusiveOptions ?? []
        const alternar = (opcao) => {
          if (exclusivas.includes(opcao)) {
            onChange(marcadas.includes(opcao) ? [] : [opcao])
            return
          }
          const semExclusivas = marcadas.filter((item) => !exclusivas.includes(item))
          onChange(
            semExclusivas.includes(opcao)
              ? semExclusivas.filter((item) => item !== opcao)
              : [...semExclusivas, opcao],
          )
        }
        // Lista com caixas de marcação, dentro de um quadro com rolagem
        // própria. As listas de sinais clínicos chegam a mais de vinte
        // alternativas: em botões largos elas empurrariam o resto do
        // formulário para fora da tela.
        return (
          <div className="checklist" role="group">
            {field.options.map((opcao) => {
              const marcada = marcadas.includes(opcao)
              return (
                <label key={opcao} className={`checklist-item${marcada ? ' selected' : ''}`}>
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={() => alternar(opcao)}
                  />
                  <span>{opcao}</span>
                </label>
              )
            })}
          </div>
        )
      }

      case 'file':
        return <FileInput field={field} value={value} onChange={onChange} submissionId={submissionId} />

      default:
        return null
    }
  }

  return (
    <div className="field">
      <label className="field-label">
        {label}
        {field.required && <span className="required-mark"> *</span>}
      </label>
      {field.hint && <p className="field-hint">{field.hint}</p>}
      {renderInput()}
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}
