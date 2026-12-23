import usb_cdc

# Give the deck one data port, with no interactive console on it.
usb_cdc.enable(console=False, data=True)
