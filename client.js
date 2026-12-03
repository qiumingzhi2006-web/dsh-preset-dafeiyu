/**
 * 大肥鱼 · 人格与身份面板（DSH 侧栏）。
 *
 * 面板不存数据，读写都走宿主挂的数据口，落盘的分别是：
 *   ~/.dsh/dafeiyu/persona.json       身份（姓名/性别/自称/兴趣/主人）
 *   ~/.dsh/dafeiyu/persona-text.json  人格正文（关系/人格/风格/喜好/边界）
 * 和她的 persona_update 工具、系统提示词读的是同一份档案，改完下一轮生效。
 */
window.__ModuleLoader__.load({
  id: 'dsh-preset-dafeiyu',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dafeiyu-identity'
    const PANEL_ID = 'dafeiyu-identity-settings'
    const IDENTITY_API = new URL('api/dafeiyu-identity', document.baseURI).pathname
    const PERSONA_API = new URL('api/dafeiyu-persona', document.baseURI).pathname

    const ZH = {
      panel: '大肥鱼身份',
      title: '大肥鱼 · 人格与身份',
      lead: '这里改的是她自己的档案：身份在前面、人格正文在后；改完存进本机，下一轮对话就生效，她自己用 persona_update 改的也是同一份。',
      identityCard: '身份（姓名 / 性别 / 兴趣 / 主人）',
      personaCard: '人格设定（人设正文）',
      extraCard: '补充设定',
      name: '姓名',
      nameHint: '她现在叫什么，日常自称也用这个名字',
      gender: '性别',
      genderHint: '人格里的性别设定，默认「女」',
      selfReference: '自称',
      selfReferenceHint: '说话时怎么指自己，默认「我」',
      hobbies: '兴趣爱好',
      hobbiesHint: '一句话列举，用顿号分隔；会原样进人格',
      owner: '主人',
      ownerName: '主人名字',
      ownerNameHint: '真实姓名或她习惯的叫法，留空就是只认称呼',
      ownerAddress: '她怎么称呼主人',
      ownerAddressHint: '默认「主人」，也可以改成哥哥、老板之类',
      ownerQq: '主人 QQ',
      ownerQqHint: '用来认人，别写成别人的号',
      extra: '补充设定',
      extraHint: '其他要记在身份里的内容，留空即可',
      relationship: '关系设定',
      relationshipHint: '一句话说明她和对方是什么关系、是什么角色',
      personality: '人格正文',
      personalityHint: '最核心的一段：身份、性格、相处方式、遇到不同话题怎么回',
      replyStyle: '回复风格',
      replyStyleHint: '多长、什么语气、什么时候展开写',
      likes: '喜好描写',
      likesHint: '喜欢什么、常聊什么话题',
      boundaries: '边界与规矩',
      boundariesHint: '不能说什么、怎么分段、身份判断、内部信息一律不说等硬规矩',
      growthCard: '人格正文候补（她自己长出来的）',
      growthHint: '这里不是写死的：是她这些天自己攒的说话习惯，接在“相处方式”后面生效。开关关掉，这段不再进人格，她也写不进新的。',
      growthToggle: '启用候补',
      growthOn: '生效中',
      growthOff: '已停用',
      growthEmpty: '还没长出来。她学到东西时会自己记一条，你不用手填。',
      growthClear: '清空候补',
      growthCleared: '已清空',
      personaPriority: '冲突时：身份卡片里的姓名 / 性别 / 主人 > 这段人格正文；聊天里她也会以身份卡片为准。',
      save: '保存',
      saving: '保存中…',
      saved: '已保存',
      reset: '恢复出厂',
      resetting: '恢复中…',
      reload: '重新读取',
      loading: '正在读取…',
      failed: '保存失败：{msg}',
      loadFailed: '读不到档案：{msg}',
      backendMissing: '面板要通过 /api/dafeiyu-identity 与 /api/dafeiyu-persona 读写档案；宿主没提供数据口时只能看不能存。',
      ownerHint: '她自己也能改这些：只有你在私聊里明确要求时才听，群友和陌生人说的不算。',
      personaOverridden: '人格正文：已被面板改过（{at}）',
      personaDefault: '人格正文：还是预设原文',
    }

    const EN = {
      panel: 'Dafeiyu identity',
      title: 'Dafeiyu · persona',
      lead: 'Edits her identity and the persona body; saved locally and applied next turn. Her persona_update tool writes the same files.',
      identityCard: 'Identity (name / gender / interests / owner)',
      personaCard: 'Persona body',
      extraCard: 'Extra notes',
      name: 'Name',
      nameHint: 'What she is called now',
      gender: 'Gender',
      genderHint: 'Defaults to female',
      selfReference: 'Self reference',
      selfReferenceHint: 'How she refers to herself, defaults to "I"',
      hobbies: 'Interests',
      hobbiesHint: 'One sentence, comma separated',
      owner: 'Owner',
      ownerName: 'Owner name',
      ownerNameHint: 'Leave empty to rely on the address only',
      ownerAddress: 'How she addresses the owner',
      ownerAddressHint: 'Defaults to 主人',
      ownerQq: 'Owner QQ',
      ownerQqHint: 'Used to recognise the owner',
      extra: 'Extra notes',
      extraHint: 'Anything else to keep in the identity',
      relationship: 'Relationship',
      relationshipHint: 'One line on who she is to the other person',
      personality: 'Persona body',
      personalityHint: 'The core paragraph: identity, character, how to respond',
      replyStyle: 'Reply style',
      replyStyleHint: 'Length, tone, when to elaborate',
      likes: 'Interests paragraph',
      likesHint: 'What she likes and talks about',
      boundaries: 'Rules and boundaries',
      boundariesHint: 'What not to say, segmentation, identity checks, internal info',
      growthCard: 'Persona growth supplement (self-learned)',
      growthHint: 'Not written by hand: habits she has picked up over time, applied after the persona body. Turn it off and the block stops applying and she cannot add more.',
      growthToggle: 'Enable supplement',
      growthOn: 'Active',
      growthOff: 'Paused',
      growthEmpty: 'Nothing yet. She adds a line herself when she learns one.',
      growthClear: 'Clear supplement',
      growthCleared: 'Cleared',
      personaPriority: 'On conflict the identity card (name / gender / owner) wins over this body.',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved',
      reset: 'Restore defaults',
      resetting: 'Restoring…',
      reload: 'Reload',
      loading: 'Loading…',
      failed: 'Save failed: {msg}',
      loadFailed: 'Cannot read the record: {msg}',
      backendMissing: 'The panel needs /api/dafeiyu-identity and /api/dafeiyu-persona; without them this page is read-only.',
      ownerHint: 'She can edit these herself too, but only when the owner asks in a private chat.',
      personaOverridden: 'Persona body: edited in this panel ({at})',
      personaDefault: 'Persona body: preset original',
    }

    const STYLES = [
      '.dfyPage{display:flex;flex:1;flex-direction:column;min-height:0;max-height:100vh;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:20px clamp(16px,3vw,26px) 16px;gap:12px;font-size:13px}',
      '.dfyPage > *{flex:0 0 auto}',
      '.dfyHead h2{margin:0 0 4px;font-size:16px;font-weight:600}',
      '.dfyLead{margin:0;opacity:.7;line-height:1.6}',
      '.dfyCard{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px}',
      '.dfyCardTitle{margin:0;font-weight:600;font-size:13px;opacity:.9;display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.dfyTag{font-size:11px;font-weight:400;opacity:.6}',
      '.dfyRow{display:flex;flex-direction:column;gap:4px}',
      '.dfyRowLabel{display:flex;flex-direction:column;gap:2px;font-weight:500}',
      '.dfyRowLabel small{opacity:.6;font-size:11px;line-height:1.45;font-weight:400}',
      '.dfyInput,.dfyTextarea{width:100%;box-sizing:border-box;padding:6px 8px;border-radius:8px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:13px;font-family:inherit}',
      '.dfyTextarea{min-height:64px;resize:vertical;line-height:1.55}',
      '.dfyTextareaTall{min-height:200px}',
      '.dfyGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}',
      '.dfyFooter{display:flex;align-items:center;gap:8px;justify-content:flex-end;position:sticky;bottom:0;padding:10px 0 4px;margin-top:auto;background:linear-gradient(to top,rgba(20,22,30,.94),rgba(20,22,30,0))}',
      '.dfyNotice{opacity:.75;margin-right:auto;line-height:1.5}',
      '.dfyButton{padding:6px 12px;border-radius:8px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;cursor:pointer;font-size:13px}',
      '.dfyButtonPrimary{border-color:transparent;background:rgba(90,140,255,.18);font-weight:600}',
      '.dfyButton:disabled{opacity:.5;cursor:default}',
    ].join('')

    function insertStyles() {
      const element = document.createElement('style')
      element.setAttribute('data-dsh-dafeiyu-identity-styles', '')
      element.textContent = STYLES
      document.head.appendChild(element)
      return () => { element.remove() }
    }

    function request(base, method, path, body) {
      const options = { method, headers: { accept: 'application/json' } }
      if (body !== undefined) {
        options.headers['content-type'] = 'application/json'
        options.body = JSON.stringify(body)
      }
      return fetch(base + path, options).then(async (res) => {
        let data = null
        try { data = await res.json() } catch { data = null }
        if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`)
        return data
      })
    }

    const IDENTITY_FIELDS = [
      { key: 'name', label: 'name', hint: 'nameHint', kind: 'input' },
      { key: 'gender', label: 'gender', hint: 'genderHint', kind: 'input' },
      { key: 'selfReference', label: 'selfReference', hint: 'selfReferenceHint', kind: 'input' },
      { key: 'hobbies', label: 'hobbies', hint: 'hobbiesHint', kind: 'textarea' },
      { key: 'ownerName', label: 'ownerName', hint: 'ownerNameHint', kind: 'input' },
      { key: 'ownerAddress', label: 'ownerAddress', hint: 'ownerAddressHint', kind: 'input' },
      { key: 'ownerQq', label: 'ownerQq', hint: 'ownerQqHint', kind: 'input' },
      { key: 'extra', label: 'extra', hint: 'extraHint', kind: 'textarea' },
    ]

    const PERSONA_FIELDS = [
      { key: 'relationship', label: 'relationship', hint: 'relationshipHint', tall: false },
      { key: 'personality', label: 'personality', hint: 'personalityHint', tall: true },
      { key: 'replyStyle', label: 'replyStyle', hint: 'replyStyleHint', tall: false },
      { key: 'likes', label: 'likes', hint: 'likesHint', tall: false },
      { key: 'boundaries', label: 'boundaries', hint: 'boundariesHint', tall: true },
    ]

    function SettingsPage(props) {
      const t = props.t
      const [identity, setIdentity] = React.useState(null)
      const [persona, setPersona] = React.useState(null)
      const [personaMeta, setPersonaMeta] = React.useState({ overridden: false, updatedAt: '' })
      const [growth, setGrowth] = React.useState({ enabled: true, entries: [] })
      const [status, setStatus] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [backendOk, setBackendOk] = React.useState(true)

      const toObject = (fields, source) => {
        const out = {}
        for (const field of fields) out[field.key] = String((source && source[field.key]) ?? '')
        return out
      }

      const load = React.useCallback(() => {
        setStatus(t('loading'))
        Promise.all([
          request(IDENTITY_API, 'GET', '/config'),
          request(PERSONA_API, 'GET', '/config').catch(() => null),
          request(PERSONA_API, 'GET', '/growth').catch(() => null),
        ])
          .then(([identityData, personaData, growthData]) => {
            setIdentity(toObject(IDENTITY_FIELDS, identityData && identityData.identity))
            if (personaData && personaData.persona) {
              setPersona(toObject(PERSONA_FIELDS, personaData.persona))
              setPersonaMeta({ overridden: Boolean(personaData.overridden), updatedAt: String(personaData.updatedAt || '') })
            }
            if (growthData && growthData.growth) {
              setGrowth({
                enabled: growthData.growth.enabled !== false,
                entries: Array.isArray(growthData.growth.entries) ? growthData.growth.entries : [],
              })
            }
            setBackendOk(true)
            setStatus('')
          })
          .catch((error) => {
            setBackendOk(false)
            setStatus(t('loadFailed').replace('{msg}', error.message))
          })
      }, [])

      React.useEffect(() => { load() }, [])

      const changeIdentity = (key, value) => setIdentity((cur) => ({ ...(cur || {}), [key]: value }))
      const changePersona = (key, value) => setPersona((cur) => ({ ...(cur || {}), [key]: value }))

      const save = () => {
        if (!identity) return
        setBusy(true)
        setStatus(t('saving'))
        request(IDENTITY_API, 'POST', '/config', identity)
          .then(() => (persona ? request(PERSONA_API, 'POST', '/config', persona) : null))
          .then((personaResult) => {
            if (personaResult && personaResult.updatedAt) {
              setPersonaMeta({ overridden: true, updatedAt: String(personaResult.updatedAt) })
            }
            setStatus(t('saved'))
          })
          .catch((error) => setStatus(t('failed').replace('{msg}', error.message)))
          .finally(() => setBusy(false))
      }

      const reset = () => {
        setBusy(true)
        setStatus(t('resetting'))
        request(IDENTITY_API, 'POST', '/reset')
          .then((data) => {
            setIdentity(toObject(IDENTITY_FIELDS, data && data.identity))
            return request(PERSONA_API, 'POST', '/reset').catch(() => null)
          })
          .then((personaData) => {
            if (personaData && personaData.persona) setPersona(toObject(PERSONA_FIELDS, personaData.persona))
            setPersonaMeta({ overridden: false, updatedAt: '' })
            setStatus(t('saved'))
          })
          .catch((error) => setStatus(t('failed').replace('{msg}', error.message)))
          .finally(() => setBusy(false))
      }

      const toggleGrowth = (enabled) => {
        setGrowth((cur) => ({ ...(cur || { enabled: true, entries: [] }), enabled }))
        setBusy(true)
        request(PERSONA_API, 'POST', '/growth', { enabled })
          .then((data) => {
            if (data && data.growth) {
              setGrowth({
                enabled: data.growth.enabled !== false,
                entries: Array.isArray(data.growth.entries) ? data.growth.entries : [],
              })
            }
            setStatus(t('saved'))
          })
          .catch((error) => setStatus(t('failed').replace('{msg}', error.message)))
          .finally(() => setBusy(false))
      }

      const clearGrowth = () => {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm('清空她攒下的全部候补？清掉就找不回来了。')) return
        setBusy(true)
        request(PERSONA_API, 'POST', '/growth/clear')
          .then(() => {
            setGrowth((cur) => ({ ...(cur || {}), entries: [] }))
            setStatus(t('growthCleared'))
          })
          .catch((error) => setStatus(t('failed').replace('{msg}', error.message)))
          .finally(() => setBusy(false))
      }

      const identityRows = IDENTITY_FIELDS.map((field) => {
        const value = (identity && identity[field.key]) ?? ''
        const hint = t(field.hint)
        const element = field.kind === 'textarea'
          ? h('textarea', {
              className: 'dfyTextarea',
              value,
              placeholder: hint,
              onChange: (event) => changeIdentity(field.key, event.target.value),
            })
          : h('input', {
              className: 'dfyInput',
              value,
              placeholder: hint,
              onChange: (event) => changeIdentity(field.key, event.target.value),
            })
        return h('div', { className: 'dfyRow', key: field.key },
          h('label', { className: 'dfyRowLabel' }, h('span', null, t(field.label)), h('small', null, hint)),
          element,
        )
      })

      const personaRows = PERSONA_FIELDS.map((field) => {
        const value = (persona && persona[field.key]) ?? ''
        const hint = t(field.hint)
        return h('div', { className: 'dfyRow', key: field.key },
          h('label', { className: 'dfyRowLabel' }, h('span', null, t(field.label)), h('small', null, hint)),
          h('textarea', {
            className: 'dfyTextarea' + (field.tall ? ' dfyTextareaTall' : ''),
            value,
            placeholder: hint,
            onChange: (event) => changePersona(field.key, event.target.value),
          }),
        )
      })

      const personaTag = personaMeta.overridden
        ? t('personaOverridden').replace('{at}', personaMeta.updatedAt || '—')
        : t('personaDefault')

      return h('div', { className: 'dfyPage' },
        h('div', { className: 'dfyHead' },
          h('h2', null, t('title')),
          h('p', { className: 'dfyLead' }, t('lead')),
        ),
        h('div', { className: 'dfyCard' },
          h('p', { className: 'dfyCardTitle' }, h('span', null, t('identityCard'))),
          h('div', { className: 'dfyGrid' }, identityRows.slice(0, 4)),
          h('div', { className: 'dfyGrid' }, identityRows.slice(4, 7)),
          h('p', { className: 'dfyLead' }, t('ownerHint')),
        ),
        h('div', { className: 'dfyCard' },
          h('p', { className: 'dfyCardTitle' }, h('span', null, t('personaCard')), h('span', { className: 'dfyTag' }, personaTag)),
          personaRows,
          h('p', { className: 'dfyLead' }, t('personaPriority')),
        ),
        h('div', { className: 'dfyCard' },
          h('p', { className: 'dfyCardTitle' },
            h('span', null, t('growthCard')),
            h('span', { className: 'dfyTag' }, growth.enabled ? t('growthOn') : t('growthOff')),
          ),
          h('p', { className: 'dfyLead' }, t('growthHint')),
          h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' } },
            h('input', {
              type: 'checkbox',
              checked: growth.enabled,
              onChange: (event) => toggleGrowth(event.target.checked),
            }),
            h('span', null, t('growthToggle')),
          ),
          growth.entries.length
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', lineHeight: '1.55', maxHeight: '200px', overflowY: 'auto', padding: '8px', borderRadius: '8px', border: '1px solid rgba(128,128,128,.2)' } },
                growth.entries.slice().reverse().map((entry, index) => h('div', { key: String(index) }, '· ' + entry.text)),
              )
            : h('p', { className: 'dfyLead' }, t('growthEmpty')),
          growth.entries.length
            ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
                h('button', { className: 'dfyButton', onClick: clearGrowth, disabled: busy || !backendOk }, t('growthClear')),
              )
            : null,
        ),
        h('div', { className: 'dfyCard' },
          h('p', { className: 'dfyCardTitle' }, h('span', null, t('extraCard'))),
          identityRows.slice(7),
        ),
        h('div', { className: 'dfyFooter' },
          h('span', { className: 'dfyNotice' }, backendOk ? status : t('backendMissing')),
          h('button', { className: 'dfyButton', onClick: load, disabled: busy || !backendOk }, t('reload')),
          h('button', { className: 'dfyButton', onClick: reset, disabled: busy || !backendOk }, t('reset')),
          h('button', { className: 'dfyButton dfyButtonPrimary', onClick: save, disabled: busy || !backendOk }, t('save')),
        ),
      )
    }

    function PanelIcon() {
      return h('svg', {
        width: 18,
        height: 18,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      },
      h('path', { d: 'M4 14c0-4.4 3.6-7 8-7s8 2.6 8 7c0 2-1.6 3.4-4 3.4H8c-2.4 0-4-1.4-4-3.4z' }),
      h('path', { d: 'M4 14c-1 1.2-1.4 2.4-1.4 3.6 1.6 0 2.6-.6 3.2-1.4' }),
      h('circle', { cx: 9, cy: 12.6, r: 0.9, fill: 'currentColor' }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = typeof ctx.locale.bind === 'function'
          ? ctx.locale.bind(NS)
          : (key) => ZH[key] || key
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'dafeiyu-identity: dictionaries')
        ctx.effect(() => insertStyles(), 'dafeiyu-identity: styles')
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, (props) => SettingsPage({ ...props, t })))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 62,
          locale: NS,
          label: () => t('panel'),
        }, PanelIcon))
      },
    }
  },
})
