#![no_std]
//! JRP stage0: unpacks a JRP stream in the page. No allocator, no std: tables come straight from memory.grow.
#[cfg(not(target_arch = "wasm32"))] extern crate std;
pub mod model;
#[cfg(target_arch = "wasm32")]
mod w {
    #[panic_handler] fn ph(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
    static mut OUT: usize = 0;
    /// buffer for the packed input
    #[no_mangle] pub extern "C" fn buf(n: usize) -> *mut u8 { crate::model::mk(n, 0u8).as_mut_ptr() }
    /// decode; returns the pointer, length via len()
    #[no_mangle] pub extern "C" fn unpack(p: *const u8, n: usize) -> *const u8 { let s = unsafe { core::slice::from_raw_parts(p, n) }; let o = crate::model::decode(s);
        unsafe { OUT = o.len() } o.as_ptr() }
    #[no_mangle] pub extern "C" fn len() -> usize { unsafe { OUT } }
    /// drop everything allocated so far (copy the previous output out first)
    #[no_mangle] pub extern "C" fn reset() { unsafe { crate::model::TOP[1] = crate::model::TOP[0] } }
}
