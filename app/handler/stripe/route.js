import { NextResponse } from 'next/server'
import { manejarWebhookStripe } from "@/_Pages/pagar/Componentes/pagar/servidor"
export async function POST(request) {
    try {
        console.log('🔔 Webhook Stripe recibido')
        
        // Obtener la firma del header
        const signature = request.headers.get('stripe-signature')
        
        if (!signature) {
            console.error('❌ No se encontró stripe-signature en headers')
            return NextResponse.json(
                { error: 'Falta signature de Stripe' }, 
                { status: 400 }
            )
        }
        
        // Obtener el payload raw
        const payload = await request.text()
        
        if (!payload) {
            console.error('❌ Payload vacío')
            return NextResponse.json(
                { error: 'Payload vacío' }, 
                { status: 400 }
            )
        }
        
        console.log('📝 Procesando webhook con signature:', signature.substring(0, 20) + '...')
        
        // Llamar a tu función existente
        const resultado = await manejarWebhookStripe(signature, payload)
        
        if (resultado.success) {
            console.log('✅ Webhook Stripe procesado exitosamente')
            return NextResponse.json({ received: true, message: resultado.message })
        } else {
            console.error('❌ Error al procesar webhook:', resultado.message)
            return NextResponse.json(
                { error: resultado.message }, 
                { status: 400 }
            )
        }
        
    } catch (error) {
        console.error('❌ Error crítico en webhook Stripe:', error.message)
        return NextResponse.json(
            { error: 'Error interno del servidor' }, 
            { status: 500 }
        )
    }
}

// Rechazar otros métodos HTTP
export async function GET() {
    return NextResponse.json(
        { error: 'Método no permitido. Solo POST.' }, 
        { status: 405 }
    )
}

export async function PUT() {
    return NextResponse.json(
        { error: 'Método no permitido. Solo POST.' }, 
        { status: 405 }
    )
}

export async function DELETE() {
    return NextResponse.json(
        { error: 'Método no permitido. Solo POST.' }, 
        { status: 405 }
    )
}