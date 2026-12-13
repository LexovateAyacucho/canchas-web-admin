'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { Alert02Icon, CheckmarkCircle01Icon, RefreshIcon, Store01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { createClient } from '@/utils/supabase/client'

type ConnectionStatus = {
  ambiente: 'produccion'
  estado: 'sin_vincular' | 'activa' | 'requiere_reconexion' | 'desconectada'
  vendedor_mp_id: string | null
  vinculada_at?: string | null
  cuenta?: { nombre: string | null; apodo: string | null; email: string | null } | null
}

type LocalPaymentsStatus = {
  habilitado: boolean
}

const MERCADO_PAGO_AUTH_ORIGINS = new Set([
  'https://auth.mercadopago.com.pe',
  'https://auth.mercadopago.com',
])

async function responseMessage(error: unknown): Promise<string | null> {
  if (!error || typeof error !== 'object' || !('context' in error) || !(error.context instanceof Response)) return null
  const body = await error.context.json().catch(() => null)
  return body && typeof body.error === 'string' ? body.error : null
}

export function MercadoPagoConnectionCard({ localId }: { localId: string }) {
  const [status, setStatus] = useState<ConnectionStatus | null>(null)
  const [checking, setChecking] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [localPaymentsEnabled, setLocalPaymentsEnabled] = useState<boolean | null>(null)
  const [checkingLocalPayments, setCheckingLocalPayments] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const refreshLocalPayments = useCallback(async () => {
    setCheckingLocalPayments(true)
    try {
      const { data, error } = await createClient().functions.invoke<LocalPaymentsStatus>(
        'mercadopago-local-sandbox', { body: { local_id: localId } },
      )
      if (error || !data) throw error ?? new Error('local-payments')
      setLocalPaymentsEnabled(data.habilitado)
    } catch (error) {
      setLocalPaymentsEnabled(null)
      setErrorMessage(await responseMessage(error) ?? 'No pudimos consultar el cobro online de este local.')
    } finally {
      setCheckingLocalPayments(false)
    }
  }, [localId])

  const refreshStatus = useCallback(async () => {
    try {
      const { data, error } = await createClient().functions.invoke<ConnectionStatus>(
        'mercadopago-oauth-status', { body: { ambiente: 'produccion' } },
      )
      if (error || !data || data.ambiente !== 'produccion') throw error ?? new Error('status')
      setStatus(data)
      if (data.estado === 'activa') {
        setWaiting(false)
        void refreshLocalPayments()
      } else {
        setLocalPaymentsEnabled(null)
      }
      setErrorMessage(null)
    } catch (error) {
      setErrorMessage(await responseMessage(error) ?? 'No pudimos consultar la conexión de Mercado Pago. Vuelve a intentarlo.')
    } finally {
      setChecking(false)
    }
  }, [refreshLocalPayments])

  useEffect(() => {
    const initialCheck = window.setTimeout(() => { void refreshStatus() }, 0)
    const onFocus = () => { void refreshStatus() }
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearTimeout(initialCheck)
      window.removeEventListener('focus', onFocus)
    }
  }, [refreshStatus])

  const connected = status?.estado === 'activa'
  const accountName = status?.cuenta?.nombre || status?.cuenta?.apodo || null
  const linkedDate = status?.vinculada_at && !Number.isNaN(Date.parse(status.vinculada_at))
    ? new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(status.vinculada_at))
    : null
  const needsReconnect = status?.estado === 'requiere_reconexion' || status?.estado === 'desconectada'

  async function connect() {
    const popup = window.open('about:blank', '_blank')
    if (!popup) {
      setErrorMessage('Permite abrir una pestaña para autorizar la cuenta de Mercado Pago.')
      return
    }
    popup.opener = null
    setConnecting(true)
    setErrorMessage(null)
    try {
      const { data, error } = await createClient().functions.invoke<{ authorization_url: string }>(
        'mercadopago-oauth-start', { body: { ambiente: 'produccion' } },
      )
      if (error || !data?.authorization_url) throw error ?? new Error('start')
      const url = new URL(data.authorization_url)
      if (!MERCADO_PAGO_AUTH_ORIGINS.has(url.origin)) throw new Error('origin')
      popup.location.replace(url.href)
      setWaiting(true)
    } catch (error) {
      popup.close()
      setErrorMessage(await responseMessage(error) ?? 'No se pudo iniciar la vinculación con Mercado Pago. Comprueba tu sesión e inténtalo otra vez.')
    } finally {
      setConnecting(false)
    }
  }

  async function setLocalPayments(habilitado: boolean) {
    setCheckingLocalPayments(true)
    setErrorMessage(null)
    try {
      const { data, error } = await createClient().functions.invoke<LocalPaymentsStatus>(
        'mercadopago-local-sandbox', { body: { local_id: localId, habilitado } },
      )
      if (error || !data) throw error ?? new Error('local-payments')
      setLocalPaymentsEnabled(data.habilitado)
    } catch (error) {
      setErrorMessage(await responseMessage(error) ?? 'No pudimos actualizar el cobro online de este local.')
    } finally {
      setCheckingLocalPayments(false)
    }
  }

  return (
    <Card id="mercado-pago" className="scroll-mt-24 overflow-hidden">
      <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#e7f7ff]">
            <Image src="/mplogo.png" width={38} height={27} alt="" className="h-auto w-9" />
          </div>
          <div className="space-y-1">
            <CardTitle>Mercado Pago</CardTitle>
            <CardDescription>Cobra el adelanto de tus reservas online.</CardDescription>
          </div>
        </div>
        <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${connected ? 'bg-emerald-50 text-emerald-700' : needsReconnect ? 'bg-amber-50 text-amber-800' : 'bg-muted text-muted-foreground'}`}>
          <span className={`size-1.5 rounded-full ${connected ? 'bg-emerald-500' : needsReconnect ? 'bg-amber-500' : 'bg-slate-400'}`} />
          {checking && !status ? 'Consultando' : connected ? 'Cuenta vinculada' : needsReconnect ? 'Requiere atención' : status ? 'Sin vincular' : 'Estado no disponible'}
        </span>
      </CardHeader>
      <CardContent className="space-y-5">
        {connected ? (
          <div className="rounded-2xl border border-[#ccebf7] bg-[#f5fbfe] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#087da9]">
                <HugeiconsIcon icon={CheckmarkCircle01Icon} strokeWidth={2} className="size-5" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#397386]">Cuenta que recibe los pagos</p>
                <p className="break-words font-bold text-foreground">{accountName ?? 'Cuenta de Mercado Pago vinculada'}</p>
                {status.cuenta?.email && <p className="break-all text-sm text-muted-foreground">{status.cuenta.email}</p>}
                {status.cuenta?.apodo && status.cuenta.apodo !== accountName && <p className="break-words text-sm text-muted-foreground">Usuario: {status.cuenta.apodo}</p>}
                {status.vendedor_mp_id && <p className="text-xs text-muted-foreground">ID de vendedor: {status.vendedor_mp_id}</p>}
                {linkedDate && <p className="text-xs text-muted-foreground">Vinculada el {linkedDate}</p>}
              </div>
            </div>
            {!accountName && !status.cuenta?.email && <p className="mt-3 text-xs text-muted-foreground">No hay más datos disponibles de esta cuenta.</p>}
          </div>
        ) : (
          <div className="rounded-2xl border bg-muted/25 p-4 sm:p-5">
            <p className="font-semibold">{checking && !status ? 'Comprobando conexión…' : needsReconnect ? 'Vuelve a conectar tu cuenta' : status ? 'Conecta tu cuenta para recibir pagos' : 'No pudimos comprobar la conexión'}</p>
            <p className="mt-1 text-sm text-muted-foreground">{needsReconnect ? 'La conexión necesita renovarse para continuar con los cobros online.' : 'Vincula la cuenta de Mercado Pago donde deseas recibir los adelantos.'}</p>
          </div>
        )}

        {waiting && <p role="status" className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">Completa la autorización en la otra pestaña y vuelve aquí.</p>}
        {errorMessage && <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"><HugeiconsIcon icon={Alert02Icon} strokeWidth={2} className="mt-0.5 size-4 shrink-0" />{errorMessage}</p>}

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void connect()} disabled={connecting || checking || !status} className="bg-[#009ee3] text-white hover:bg-[#0087c1] hover:shadow-none">
            {connecting && <Spinner />}{connected ? 'Vincular otra cuenta' : needsReconnect ? 'Volver a vincular' : 'Conectar con Mercado Pago'}
          </Button>
          <Button type="button" variant="outline" onClick={() => { setChecking(true); void refreshStatus() }} disabled={checking || connecting}>
            {checking ? <Spinner /> : <HugeiconsIcon icon={RefreshIcon} strokeWidth={2} />}Actualizar estado
          </Button>
        </div>

        {connected && <div className="rounded-2xl border p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><HugeiconsIcon icon={Store01Icon} strokeWidth={2} className="size-5" /></span>
              <div>
                <p className="font-semibold">Cobros online en este local</p>
                <p className="mt-1 max-w-lg text-sm text-muted-foreground">Permite ofrecer el pago del adelanto desde la app. Los pagos por comprobante siguen disponibles según tu configuración.</p>
              </div>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${localPaymentsEnabled === null ? 'bg-muted text-muted-foreground' : localPaymentsEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              {localPaymentsEnabled === null ? 'Sin consultar' : localPaymentsEnabled ? 'Habilitados' : 'Deshabilitados'}
            </span>
          </div>
          <Button type="button" className="mt-4" size="sm" variant="outline" onClick={() => void setLocalPayments(!localPaymentsEnabled)} disabled={checkingLocalPayments || localPaymentsEnabled === null}>
            {checkingLocalPayments && <Spinner />}{localPaymentsEnabled ? 'Deshabilitar cobros' : 'Habilitar cobros'}
          </Button>
        </div>}
        <p className="text-xs leading-relaxed text-muted-foreground">Los pagos se acreditan en la cuenta vinculada. Grassly no retiene comisión por reserva.</p>
      </CardContent>
    </Card>
  )
}
