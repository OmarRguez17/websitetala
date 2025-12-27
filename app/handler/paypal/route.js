import { manejarWebhookPayPal } from '@/_Pages/pagar/Componentes/pagar/servidor'
import { NextResponse } from 'next/server'

export async function POST(request) {
    try {
        console.log('🔔 Webhook PayPal recibido')
        
        // Obtener headers necesarios para PayPal
        const authAlgo = request.headers.get('paypal-auth-algo')
        const transmission = request.headers.get('paypal-transmission-id')
        const certId = request.headers.get('paypal-cert-id')
        const signature = request.headers.get('paypal-transmission-sig')
        const timestamp = request.headers.get('paypal-transmission-time')
        
        console.log('📋 Headers PayPal:', {
            authAlgo: authAlgo ? 'presente' : 'ausente',
            transmission: transmission ? 'presente' : 'ausente',
            certId: certId ? 'presente' : 'ausente',
            signature: signature ? 'presente' : 'ausente',
            timestamp: timestamp ? 'presente' : 'ausente'
        })
        
        // Obtener el payload
        const payload = await request.text()
        
        if (!payload) {
            console.error('❌ Payload vacío')
            return NextResponse.json(
                { error: 'Payload vacío' }, 
                { status: 400 }
            )
        }
        
        // Construir objeto de headers para PayPal
        const paypalHeaders = {
            'paypal-auth-algo': authAlgo,
            'paypal-transmission-id': transmission,
            'paypal-cert-id': certId,
            'paypal-transmission-sig': signature,
            'paypal-transmission-time': timestamp
        }
        
        console.log('📝 Procesando webhook PayPal...')
        
        // Llamar a tu función existente (la vamos a crear)
        const resultado = await manejarWebhookPayPal(paypalHeaders, payload)
        
        if (resultado.success) {
            console.log('✅ Webhook PayPal procesado exitosamente')
            return NextResponse.json({ received: true, message: resultado.message })
        } else {
            console.error('❌ Error al procesar webhook:', resultado.message)
            return NextResponse.json(
                { error: resultado.message }, 
                { status: 400 }
            )
        }
        
    } catch (error) {
        console.error('❌ Error crítico en webhook PayPal:', error.message)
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