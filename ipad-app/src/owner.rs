//! Signs the iPad's owner in with Touch ID, Face ID or the passcode.
//!
//! iPadOS keeps a random number in the keychain and gives it to the app only after one of the
//! three, so getting it means that the owner is there. No sign-up, no server and no web address.
//! iPadOS doesn't say whose finger or face it was: everyone who can unlock the iPad is the owner
//! here, and profiles tell the players apart.

#[derive(Debug, PartialEq)]
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
pub enum Problem {
    Cancelled,
    Failed(String),
}

#[derive(Debug, PartialEq)]
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
pub enum Entry {
    Checked,
    /// The iPad has no passcode, and without one Apple offers no Touch ID or Face ID either. Anyone
    /// can open such an iPad, so the profiles are open too.
    NoPasscode,
}

fn failed(why: impl ToString) -> Problem {
    Problem::Failed(why.to_string())
}

pub fn available() -> bool {
    cfg!(target_os = "ios") || stand_in()
}

/// For trying the screens on a computer: `ORBITAL_OWNER=1` stands in for the iPad's check,
/// and `ORBITAL_OWNER=open` for an iPad without a passcode.
fn stand_in() -> bool {
    cfg!(not(target_os = "ios")) && std::env::var_os("ORBITAL_OWNER").is_some()
}

/// Asks for Touch ID, Face ID or the passcode.
pub async fn sign_in() -> Result<Entry, Problem> {
    if stand_in() {
        let open = std::env::var("ORBITAL_OWNER").is_ok_and(|v| v == "open");
        return Ok(if open { Entry::NoPasscode } else { Entry::Checked });
    }
    let (send, receive) = tokio::sync::oneshot::channel();
    // The keychain waits for the finger or the face, so it must not hold up the screen.
    std::thread::spawn(move || {
        let _ = send.send(check());
    });
    receive.await.map_err(failed)?
}

fn check() -> Result<Entry, Problem> {
    if !keychain::has_passcode()? {
        return Ok(Entry::NoPasscode);
    }
    if keychain::read()?.is_none() {
        let mut number = [0; 16];
        getrandom::fill(&mut number).map_err(failed)?;
        keychain::add(&number)?;
        // Read it back, so that the first sign-in asks as well.
        keychain::read()?.ok_or_else(|| failed("the new number is missing"))?;
    }
    Ok(Entry::Checked)
}

#[cfg(target_os = "ios")]
mod keychain {
    use super::{failed, Problem};
    use objc2::{class, msg_send, rc::Retained, runtime::{AnyObject, Bool}, AnyThread};
    use objc2_foundation::{NSData, NSError, NSMutableDictionary, NSNumber, NSString};
    use std::ptr;

    // The CF types in these are the same objects as Foundation's NSString, NSData and NSDictionary.
    #[link(name = "Security", kind = "framework")]
    extern "C" {
        static kSecClass: &'static NSString;
        static kSecClassGenericPassword: &'static NSString;
        static kSecAttrService: &'static NSString;
        static kSecAttrAccount: &'static NSString;
        static kSecAttrAccessControl: &'static NSString;
        static kSecAttrAccessibleWhenUnlockedThisDeviceOnly: &'static NSString;
        static kSecValueData: &'static NSString;
        static kSecReturnData: &'static NSString;
        static kSecUseAuthenticationContext: &'static NSString;
        fn SecItemAdd(item: &NSMutableDictionary<NSString, AnyObject>, result: *mut *mut AnyObject) -> i32;
        fn SecItemCopyMatching(query: &NSMutableDictionary<NSString, AnyObject>, result: *mut *mut AnyObject) -> i32;
        fn SecAccessControlCreateWithFlags(allocator: *const AnyObject, protection: &NSString, flags: usize, error: *mut *mut NSError) -> *mut AnyObject;
    }
    #[link(name = "LocalAuthentication", kind = "framework")]
    extern "C" {}

    const NOT_FOUND: i32 = -25300;
    const CANCELED: i32 = -128;
    const AUTH_FAILED: i32 = -25293;
    const USER_PRESENCE: usize = 1; // kSecAccessControlUserPresence: Touch ID, Face ID or the passcode
    const OWNER_POLICY: isize = 2; // LAPolicyDeviceOwnerAuthentication: the same three

    fn item() -> Retained<NSMutableDictionary<NSString, AnyObject>> {
        let item = NSMutableDictionary::<NSString, AnyObject>::new();
        // SAFETY: the statics are valid for as long as the app runs.
        unsafe {
            item.insert(kSecClass, kSecClassGenericPassword as &AnyObject);
            item.insert(kSecAttrService, &NSString::from_str("Orbital Outpost sign-in"));
            item.insert(kSecAttrAccount, &NSString::from_str("owner"));
        }
        item
    }

    pub fn has_passcode() -> Result<bool, Problem> {
        const PASSCODE_NOT_SET: isize = -5; // LAErrorPasscodeNotSet
        // SAFETY: the types match Apple's declarations. The error is null or an object that the call hands out unowned.
        unsafe {
            let context: Retained<AnyObject> = msg_send![class!(LAContext), new];
            let mut error: *mut NSError = ptr::null_mut();
            let can: Bool = msg_send![&*context, canEvaluatePolicy: OWNER_POLICY, error: &mut error];
            if can.as_bool() {
                return Ok(true);
            }
            match Retained::retain(error) {
                Some(e) if e.code() == PASSCODE_NOT_SET => Ok(false),
                Some(e) => Err(failed(format!("check {}", e.code()))),
                None => Err(failed("check refused")),
            }
        }
    }

    pub fn read() -> Result<Option<Vec<u8>>, Problem> {
        // SAFETY: the types match Apple's declarations, and SecItemCopyMatching returns an owned NSData.
        unsafe {
            let context: Retained<AnyObject> = msg_send![class!(LAContext), new];
            let _: () = msg_send![&*context, setLocalizedReason: &*NSString::from_str("Sign in to choose your profile.")];
            let query = item();
            query.insert(kSecReturnData, &NSNumber::new_bool(true));
            query.insert(kSecUseAuthenticationContext, &context);
            let mut found = ptr::null_mut();
            match SecItemCopyMatching(&query, &mut found) {
                0 => {
                    let data = Retained::from_raw(found.cast::<NSData>()).ok_or_else(|| failed("empty keychain item"))?;
                    Ok(Some(data.to_vec()))
                }
                NOT_FOUND => Ok(None),
                CANCELED | AUTH_FAILED => Err(Problem::Cancelled),
                code => Err(failed(format!("keychain read {code}"))),
            }
        }
    }

    pub fn add(id: &[u8]) -> Result<(), Problem> {
        // SAFETY: the types match Apple's declarations, and the access control is an owned object.
        unsafe {
            let access = SecAccessControlCreateWithFlags(ptr::null(), kSecAttrAccessibleWhenUnlockedThisDeviceOnly, USER_PRESENCE, ptr::null_mut());
            let access = Retained::from_raw(access).ok_or_else(|| failed("no access control"))?;
            let new = item();
            new.insert(kSecAttrAccessControl, &access);
            new.insert(kSecValueData, &NSData::initWithBytes_length(NSData::alloc(), id.as_ptr().cast(), id.len()));
            match SecItemAdd(&new, ptr::null_mut()) {
                0 => Ok(()),
                code => Err(failed(format!("keychain add {code}"))),
            }
        }
    }
}

#[cfg(not(target_os = "ios"))]
mod keychain {
    use super::{failed, Problem};

    pub fn has_passcode() -> Result<bool, Problem> {
        Ok(true)
    }

    pub fn read() -> Result<Option<Vec<u8>>, Problem> {
        Err(failed("the sign-in runs on the iPad only"))
    }

    pub fn add(_id: &[u8]) -> Result<(), Problem> {
        Err(failed("the sign-in runs on the iPad only"))
    }
}
