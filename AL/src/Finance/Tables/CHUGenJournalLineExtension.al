tableextension 50164 "CHU Gen Jnl Line Ext." extends "Gen. Journal Line"
{
    fields
    {
        field(50100; "CHU Application No."; Code[20]) { Caption = 'Application No.'; DataClassification = CustomerContent; }
        field(50101; "CHU Payment Code"; Code[50]) { Caption = 'Payment Code'; DataClassification = CustomerContent; }
        field(50102; "CHU Programme Code"; Code[10]) { Caption = 'Programme Code'; DataClassification = CustomerContent; }
        field(50103; "CHU Department Code"; Code[20]) { Caption = 'Department Code'; DataClassification = CustomerContent; }
    }
}
